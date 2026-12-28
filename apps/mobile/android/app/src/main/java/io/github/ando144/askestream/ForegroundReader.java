package io.github.ando144.askestream;

import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;

/** Tells which app is in front, from the usage events. Names stay in memory: never saved or logged. */
final class ForegroundReader {

    private static final long FIRST_WINDOW_MS = 60_000L;
    private static final long WINDOW_MS = 10_000L;

    private final UsageStatsManager usage;
    private long window = FIRST_WINDOW_MS;
    private String current;

    ForegroundReader(Context ctx) {
        usage = ctx.getSystemService(UsageStatsManager.class);
    }

    /** The package in front, or null while unknown. */
    String read() {
        if (usage == null) return current;
        long now = System.currentTimeMillis();
        UsageEvents events = usage.queryEvents(now - window, now);
        window = WINDOW_MS;
        // null while the phone is still locked after a restart.
        if (events == null) return current;
        UsageEvents.Event event = new UsageEvents.Event();
        long latest = Long.MIN_VALUE;
        while (events.hasNextEvent()) {
            events.getNextEvent(event);
            // Same value as ACTIVITY_RESUMED, and it exists on Android 8 too.
            if (event.getEventType() != UsageEvents.Event.MOVE_TO_FOREGROUND) continue;
            if (event.getTimeStamp() < latest) continue;
            latest = event.getTimeStamp();
            current = event.getPackageName();
        }
        return current;
    }
}
