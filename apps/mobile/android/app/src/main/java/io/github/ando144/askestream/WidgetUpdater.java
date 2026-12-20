package io.github.ando144.askestream;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.graphics.Bitmap;
import android.os.Build;
import android.util.SizeF;
import android.widget.RemoteViews;
import androidx.annotation.Nullable;
import java.util.HashMap;
import java.util.Map;

/** Repaints the three widgets. All calls come from the main thread. */
final class WidgetUpdater {

    // Below this height (dp) a widget is the 4x1 layout; from here on, the 4x2 one.
    private static final int LARGE_MIN_HEIGHT_DP = 100;
    private static final SizeF SMALL_SIZE = new SizeF(250, 40);
    private static final SizeF LARGE_SIZE = new SizeF(250, 110);

    private static volatile String lastKey = "";

    private WidgetUpdater() {}

    static void refreshAll(Context c) {
        Context app = c.getApplicationContext();
        WidgetSnapshot snapshot = WidgetStore.snapshot(app);
        lastKey = snapshot.key();
        Bitmap art = snapshot.hasArt ? WidgetStore.loadArt(app) : null;
        AppWidgetManager manager = AppWidgetManager.getInstance(app);
        refreshKind(app, manager, WidgetViews.Kind.COMBO, ComboWidgetProvider.class, snapshot, art);
        refreshKind(app, manager, WidgetViews.Kind.PLAYER, PlayerWidgetProvider.class, snapshot, art);
        refreshKind(
                app,
                manager,
                WidgetViews.Kind.SHORTCUTS,
                ShortcutsWidgetProvider.class,
                snapshot,
                art);
    }

    static void refreshIfChanged(Context c) {
        if (!WidgetStore.snapshot(c).key().equals(lastKey)) {
            refreshAll(c);
        }
    }

    private static void refreshKind(
            Context c,
            AppWidgetManager manager,
            WidgetViews.Kind kind,
            Class<?> provider,
            WidgetSnapshot snapshot,
            @Nullable Bitmap art) {
        for (int id : manager.getAppWidgetIds(new ComponentName(c, provider))) {
            manager.updateAppWidget(id, viewsFor(c, manager, id, kind, snapshot, art));
        }
    }

    private static RemoteViews viewsFor(
            Context c,
            AppWidgetManager manager,
            int id,
            WidgetViews.Kind kind,
            WidgetSnapshot snapshot,
            @Nullable Bitmap art) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Map<SizeF, RemoteViews> bySize = new HashMap<>();
            bySize.put(SMALL_SIZE, WidgetViews.build(c, kind, false, snapshot, art));
            bySize.put(LARGE_SIZE, WidgetViews.build(c, kind, true, snapshot, art));
            return new RemoteViews(bySize);
        }
        int minHeight =
                manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
        return WidgetViews.build(c, kind, minHeight >= LARGE_MIN_HEIGHT_DP, snapshot, art);
    }
}
