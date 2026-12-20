package io.github.ando144.askestream;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONException;
import org.json.JSONObject;

/** Handles the widget buttons: talks to the live app, or opens it when it is not running. */
public class WidgetActionReceiver extends BroadcastReceiver {

    private static final String TAG = "WidgetAction";
    private static final String CHANNEL = "widget_channel";
    private static final int NOTIFICATION_ID = 4202;
    private static final long LAUNCH_WAIT_MS = 4000;

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent == null ? null : intent.getStringExtra(WidgetActions.EXTRA_ACTION);
        if (action == null || !WidgetActions.BUTTON_ACTIONS.contains(action)) return;
        if (WidgetStore.appAlive) {
            dispatchToApp(action);
            return;
        }
        openAppAndWait(context.getApplicationContext(), goAsync());
    }

    private static void dispatchToApp(String action) {
        try {
            AutoHub.get().dispatch(new JSONObject().put("action", action));
        } catch (JSONException e) {
            Log.w(TAG, "Could not build the widget action", e);
        }
    }

    /** Starts the app to resume; if it does not come alive in time, asks the user to tap. */
    private static void openAppAndWait(Context context, PendingResult result) {
        try {
            context.startActivity(WidgetActions.openAppIntent(context, "play"));
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not start the app from the widget", e);
        }
        new Handler(Looper.getMainLooper())
                .postDelayed(
                        () -> {
                            try {
                                if (!WidgetStore.appAlive) askToOpen(context);
                            } finally {
                                result.finish();
                            }
                        },
                        LAUNCH_WAIT_MS);
    }

    private static void askToOpen(Context context) {
        WidgetStore.setNeedsOpen(context, true);
        WidgetUpdater.refreshAll(context);
        showOpenAppNotification(context);
    }

    private static void showOpenAppNotification(Context context) {
        boolean allowed =
                Build.VERSION.SDK_INT < 33
                        || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                                == PackageManager.PERMISSION_GRANTED;
        if (!allowed) return;
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(
                    new NotificationChannel(
                            CHANNEL,
                            context.getString(R.string.widget_channel),
                            NotificationManager.IMPORTANCE_HIGH));
        }
        NotificationCompat.Builder builder =
                new NotificationCompat.Builder(context, CHANNEL)
                        .setSmallIcon(R.drawable.ic_stat_download)
                        .setContentTitle(context.getString(R.string.app_name))
                        .setContentText(context.getString(R.string.widget_notification))
                        .setContentIntent(WidgetActions.openApp(context, "play"))
                        .setAutoCancel(true);
        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, builder.build());
    }
}
