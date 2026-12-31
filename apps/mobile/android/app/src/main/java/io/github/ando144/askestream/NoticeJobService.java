package io.github.ando144.askestream;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.json.JSONException;
import org.json.JSONObject;

/** The two daily checks, run by Android even with the app closed: new version and Recap. */
public class NoticeJobService extends JobService {

    /** Extra of the intent a tapped notification opens the app with. */
    static final String EXTRA_TARGET = "aske.notice";

    private static final String TAG = "AskeNotices";
    private static final int UPDATE_JOB = 7001;
    private static final int RECAP_JOB = 7002;
    private static final int UPDATE_NOTIFICATION = 7101;
    private static final int RECAP_NOTIFICATION = 7102;
    private static final String UPDATE_CHANNEL = "aske_updates";
    private static final String RECAP_CHANNEL = "aske_recaps";

    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    /** Schedules or cancels both jobs to match the configuration. */
    static void schedule(Context context, JSONObject config) {
        apply(context, UPDATE_JOB, config.optBoolean("updates"), JobInfo.NETWORK_TYPE_ANY);
        apply(context, RECAP_JOB, config.optBoolean("recaps"), JobInfo.NETWORK_TYPE_NONE);
    }

    private static void apply(Context context, int id, boolean enabled, int network) {
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (!enabled) {
            scheduler.cancel(id);
            return;
        }
        // Scheduling it again would restart its period every time the app opens.
        if (scheduler.getPendingJob(id) != null) return;
        JobInfo job =
                new JobInfo.Builder(id, new ComponentName(context, NoticeJobService.class))
                        .setPeriodic(TimeUnit.DAYS.toMillis(1))
                        .setRequiredNetworkType(network)
                        .setPersisted(true)
                        .build();
        if (scheduler.schedule(job) != JobScheduler.RESULT_SUCCESS) {
            Log.w(TAG, "Android refused to schedule job " + id);
        }
    }

    /** Whether the user lets the app notify (permission and app switch). */
    static boolean allowed(Context context) {
        return NotificationManagerCompat.from(context).areNotificationsEnabled();
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        worker.execute(
                () -> {
                    try {
                        run(params.getJobId());
                    } catch (IOException | JSONException | RuntimeException
                            | PackageManager.NameNotFoundException e) {
                        Log.w(TAG, "Notification check failed, next try tomorrow", e);
                    }
                    jobFinished(params, false);
                });
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }

    @Override
    public void onDestroy() {
        worker.shutdown();
        super.onDestroy();
    }

    private void run(int jobId)
            throws IOException, JSONException, PackageManager.NameNotFoundException {
        // Without permission nothing is checked or marked: it may be granted later.
        if (!allowed(this)) return;
        if (jobId == UPDATE_JOB) checkUpdate();
        else if (jobId == RECAP_JOB) checkRecap();
    }

    private void checkUpdate()
            throws IOException, JSONException, PackageManager.NameNotFoundException {
        if (!NoticeStore.config(this).optBoolean("updates")) return;
        NoticeRules.Release release = ReleaseCheck.latest();
        String installed = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        // Read after the request: the app may have shown this version in the meantime.
        String key =
                NoticeRules.updateKey(
                        release, installed, Build.SUPPORTED_ABIS, NoticeStore.handled(this));
        JSONObject config = NoticeStore.config(this);
        JSONObject texts = config.optJSONObject("texts");
        if (key == null || texts == null || !config.optBoolean("updates")) return;
        String version = key.substring(2);
        show(
                UPDATE_CHANNEL,
                texts.optString("updatesChannel"),
                UPDATE_NOTIFICATION,
                texts.optString("updateTitle").replace("{version}", version),
                texts.optString("updateText").replace("{version}", version),
                "update");
        NoticeStore.markHandled(this, key);
    }

    private void checkRecap() {
        JSONObject config = NoticeStore.config(this);
        JSONObject texts = config.optJSONObject("texts");
        if (texts == null || !config.optBoolean("recaps")) return;
        NoticeRules.Recap recap =
                NoticeRules.dueRecap(
                        NoticeStore.playMonths(config), LocalDate.now(), NoticeStore.handled(this));
        if (recap == null) return;
        String prefix = "recap-year".equals(recap.target) ? "year" : "month";
        show(
                RECAP_CHANNEL,
                texts.optString("recapsChannel"),
                RECAP_NOTIFICATION,
                texts.optString(prefix + "Title"),
                texts.optString(prefix + "Text"),
                recap.target);
        NoticeStore.markHandled(this, recap.key);
    }

    private void show(
            String channel, String channelName, int id, String title, String text, String target) {
        NotificationManager manager = getSystemService(NotificationManager.class);
        // Creating it again only refreshes the name, in case the language changed.
        manager.createNotificationChannel(
                new NotificationChannel(channel, channelName, NotificationManager.IMPORTANCE_DEFAULT));
        Intent open =
                new Intent(this, MainActivity.class)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        .putExtra(EXTRA_TARGET, target);
        // The notification id as request code keeps each one's extras apart.
        PendingIntent tap =
                PendingIntent.getActivity(
                        this, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder builder =
                new NotificationCompat.Builder(this, channel)
                        .setSmallIcon(R.drawable.ic_stat_aske)
                        .setContentTitle(title)
                        .setContentText(text)
                        .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                        .setContentIntent(tap)
                        .setAutoCancel(true);
        if (NoticeRules.isQuietHour(LocalTime.now().getHour())) builder.setSilent(true);
        manager.notify(id, builder.build());
    }
}
