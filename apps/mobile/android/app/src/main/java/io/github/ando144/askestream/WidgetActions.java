package io.github.ando144.askestream;

import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import java.util.Arrays;
import java.util.List;

/** Names and PendingIntents shared by the widgets, the receiver and the plugin. */
final class WidgetActions {

    static final String ACTION = "io.github.ando144.askestream.WIDGET_ACTION";
    /** "play" | "pause" | "next" | "previous". */
    static final String EXTRA_ACTION = "action";
    /** Extra of the MainActivity intent: play | shuffle | library | search. */
    static final String EXTRA_LAUNCH = "aske_widget";

    static final List<String> BUTTON_ACTIONS = Arrays.asList("play", "pause", "next", "previous");
    static final List<String> LAUNCH_COMMANDS =
            Arrays.asList("play", "shuffle", "library", "search");

    private static final int BROADCAST_BASE = 7100;
    private static final int LAUNCH_BASE = 7200;

    private WidgetActions() {}

    static PendingIntent broadcast(Context c, String action) {
        Intent intent =
                new Intent(ACTION)
                        .setComponent(new ComponentName(c, WidgetActionReceiver.class))
                        .putExtra(EXTRA_ACTION, action);
        return PendingIntent.getBroadcast(
                c,
                BROADCAST_BASE + BUTTON_ACTIONS.indexOf(action),
                intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Opens the app; a null launch just opens it without any order. */
    static PendingIntent openApp(Context c, String launch) {
        return PendingIntent.getActivity(
                c, LAUNCH_BASE + LAUNCH_COMMANDS.indexOf(launch), openAppIntent(c, launch),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static Intent openAppIntent(Context c, String launch) {
        Intent intent =
                new Intent(c, MainActivity.class)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (launch != null) intent.putExtra(EXTRA_LAUNCH, launch);
        return intent;
    }
}
