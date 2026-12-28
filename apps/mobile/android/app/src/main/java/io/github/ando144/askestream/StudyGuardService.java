package io.github.ando144.askestream;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;
import java.util.ArrayList;
import java.util.Set;

/**
 * Study mode with allowed apps: looks every second at the app in front and brings Aske back if it is
 * not one of them. It must never trap anyone, so it stops by itself when the time is up, without a
 * permission, when Aske is swiped away or when the web page stops answering.
 */
public class StudyGuardService extends Service {

    interface Listener {
        void onReturned(String id, String label);
        void onStopped(String reason);
    }

    private static final String TAG = "StudyGuardService";
    private static final String CHANNEL = "study";
    private static final int ID = 4310;
    private static final long CHECK_MS = 1_000L;
    private static final long PERMISSION_CHECK_MS = 5_000L;
    /** The longest session the web offers, plus a margin. */
    private static final long MAX_DURATION_MS = 241L * 60 * 1000;

    private static final String EXTRA_ENDS_AT = "endsAt";
    private static final String EXTRA_ALLOWED = "allowed";
    private static final String EXTRA_TITLE = "title";
    private static final String EXTRA_TEXT = "text";

    // Shared with the plugin and the alarm, which may call from other threads.
    private static StudyGuardService instance;
    private static Listener listener;
    private static boolean active;
    private static String stoppedBy;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable tick = this::check;

    // Only touched on the main thread.
    private GuardRules rules;
    private ForegroundReader reader;
    private BroadcastReceiver screenReceiver;
    private boolean guarding;
    private boolean screenOn;
    private boolean permitted;
    private long permissionCheckedAt;
    private long endsAt;
    private int lastStartId;

    static synchronized void setListener(Listener l) {
        listener = l;
    }

    /** Throws if Android refuses to start it. */
    static synchronized void start(Context ctx, long endsAt, ArrayList<String> allowed, String title, String text) {
        Intent intent = new Intent(ctx, StudyGuardService.class)
            .putExtra(EXTRA_ENDS_AT, endsAt)
            .putStringArrayListExtra(EXTRA_ALLOWED, allowed)
            .putExtra(EXTRA_TITLE, title)
            .putExtra(EXTRA_TEXT, text);
        ctx.startForegroundService(intent);
        // onStartCommand runs later, and it takes this same lock before looking at the flag.
        active = true;
        stoppedBy = null;
    }

    /** No effect if not running. */
    static void stop(Context ctx, String reason) {
        finish(reason);
    }

    static synchronized void answered() {
        StudyGuardService service = instance;
        if (service == null) return;
        service.main.post(() -> {
            if (service.rules != null) service.rules.answered();
        });
    }

    static synchronized boolean isActive() {
        return active;
    }

    /** null while active or never started. */
    static synchronized String stoppedBy() {
        return stoppedBy;
    }

    /** The only way out: whatever the reason, it cleans up and tells the listener once. */
    private static void finish(String reason) {
        StudyGuardService service;
        Listener l;
        synchronized (StudyGuardService.class) {
            if (!active) return;
            active = false;
            stoppedBy = reason;
            service = instance;
            l = listener;
        }
        // Not created yet: onStartCommand sees it is no longer active and leaves.
        if (service != null) service.main.post(service::release);
        if (l != null) l.onStopped(reason);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        synchronized (StudyGuardService.class) {
            instance = this;
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        lastStartId = startId;
        if (intent == null) {
            finish("closed");
            stopSelf(startId);
            return START_NOT_STICKY;
        }
        try {
            showForeground(intent.getStringExtra(EXTRA_TITLE), intent.getStringExtra(EXTRA_TEXT));
            if (isActive()) guard(intent);
            else release();
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not start the study guard", e);
            finish("closed");
            release();
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        finish("closed");
    }

    @Override
    public void onDestroy() {
        // Android is taking the service away while it was still watching.
        if (guarding) finish("closed");
        cleanUp();
        synchronized (StudyGuardService.class) {
            if (instance == this) instance = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /** Starts watching; a second call just replaces the rules. */
    private void guard(Intent intent) {
        endsAt = intent.getLongExtra(EXTRA_ENDS_AT, 0L);
        long remaining = Math.min(endsAt - System.currentTimeMillis(), MAX_DURATION_MS);
        Set<String> allowed = SystemPackages.alwaysAllowed(this);
        ArrayList<String> chosen = intent.getStringArrayListExtra(EXTRA_ALLOWED);
        if (chosen != null) allowed.addAll(chosen);
        rules = new GuardRules(allowed, SystemPackages.blocked(this), SystemClock.elapsedRealtime() + remaining);
        reader = new ForegroundReader(this);
        permitted = GuardPermissions.all(this);
        permissionCheckedAt = SystemClock.elapsedRealtime();
        PowerManager power = getSystemService(PowerManager.class);
        screenOn = power == null || power.isInteractive();
        watchScreen();
        guarding = true;
        check();
    }

    private void watchScreen() {
        if (screenReceiver != null) return;
        screenReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                screenOn = Intent.ACTION_SCREEN_ON.equals(intent.getAction());
                if (screenOn) check();
                else main.removeCallbacks(tick);
            }
        };
        IntentFilter filter = new IntentFilter(Intent.ACTION_SCREEN_ON);
        filter.addAction(Intent.ACTION_SCREEN_OFF);
        registerReceiver(screenReceiver, filter);
    }

    private void check() {
        main.removeCallbacks(tick);
        if (!guarding || !isActive()) return;
        if (System.currentTimeMillis() >= endsAt) {
            finish("ended");
            return;
        }
        long now = SystemClock.elapsedRealtime();
        if (now - permissionCheckedAt >= PERMISSION_CHECK_MS) {
            permitted = GuardPermissions.all(this);
            permissionCheckedAt = now;
        }
        String front = reader.read();
        switch (rules.check(now, front, inCall(), permitted)) {
            case RETURN:
                bringBack(front);
                break;
            case STOP_ENDED:
                finish("ended");
                return;
            case STOP_PERMISSION:
                finish("permission");
                return;
            case STOP_UNANSWERED:
                finish("unanswered");
                return;
            default:
                break;
        }
        if (screenOn) main.postDelayed(tick, CHECK_MS);
    }

    private boolean inCall() {
        AudioManager audio = getSystemService(AudioManager.class);
        return audio != null && audio.getMode() != AudioManager.MODE_NORMAL;
    }

    private void bringBack(String from) {
        try {
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException e) {
            // Nobody will answer, so it counts towards giving up.
            Log.w(TAG, "Could not bring the app back", e);
            return;
        }
        Listener l;
        synchronized (StudyGuardService.class) {
            l = listener;
        }
        if (l != null) l.onReturned(from, labelOf(from));
    }

    private String labelOf(String app) {
        PackageManager pm = getPackageManager();
        try {
            return pm.getApplicationLabel(pm.getApplicationInfo(app, 0)).toString();
        } catch (PackageManager.NameNotFoundException e) {
            return "";
        }
    }

    /** Takes the service down, unless a newer start has made it active again. */
    private void release() {
        if (isActive()) return;
        guarding = false;
        cleanUp();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf(lastStartId);
    }

    private void cleanUp() {
        main.removeCallbacks(tick);
        if (screenReceiver == null) return;
        unregisterReceiver(screenReceiver);
        screenReceiver = null;
    }

    private void showForeground(String title, String text) {
        Notification notification = buildNotification(title, text);
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(ID, notification);
        }
    }

    /** Quiet, with no button to leave: tapping it opens Aske. */
    private Notification buildNotification(String title, String text) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(
            new NotificationChannel(CHANNEL, getString(R.string.study_channel), NotificationManager.IMPORTANCE_LOW)
        );
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return new Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
            .setContentTitle(title)
            .setContentText(text)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .setShowWhen(false)
            .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE))
            .build();
    }
}
