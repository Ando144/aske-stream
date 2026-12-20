package io.github.ando144.askestream;

import android.app.PendingIntent;
import android.content.Context;
import android.graphics.Bitmap;
import android.view.View;
import android.widget.RemoteViews;
import androidx.annotation.Nullable;

/** Builds the RemoteViews of the three widgets from the saved state. */
final class WidgetViews {

    enum Kind {
        COMBO,
        PLAYER,
        SHORTCUTS
    }

    private WidgetViews() {}

    static RemoteViews build(
            Context c, Kind kind, boolean large, WidgetSnapshot s, @Nullable Bitmap art) {
        RemoteViews views = new RemoteViews(c.getPackageName(), layoutFor(kind, large));
        if (kind != Kind.SHORTCUTS) {
            bindPlayer(c, views, s, art);
        }
        if (kind == Kind.SHORTCUTS || (kind == Kind.COMBO && large)) {
            bindShortcuts(c, views);
        }
        return views;
    }

    private static int layoutFor(Kind kind, boolean large) {
        switch (kind) {
            case PLAYER:
                return large ? R.layout.widget_player_large : R.layout.widget_player_small;
            case SHORTCUTS:
                return large ? R.layout.widget_shortcuts_large : R.layout.widget_shortcuts_small;
            default:
                return large ? R.layout.widget_combo_large : R.layout.widget_combo_small;
        }
    }

    private static void bindPlayer(
            Context c, RemoteViews v, WidgetSnapshot s, @Nullable Bitmap art) {
        WidgetDisplay d = WidgetDisplay.of(s.hasSong, s.playing, s.appAlive, s.needsOpen);
        v.setTextViewText(R.id.widget_title, s.hasSong ? s.title : c.getString(R.string.app_name));
        v.setTextViewText(R.id.widget_subtitle, subtitle(c, s, d));
        if (art != null) {
            v.setImageViewBitmap(R.id.widget_art, art);
        } else {
            v.setImageViewResource(R.id.widget_art, R.drawable.widget_art_placeholder);
        }
        v.setImageViewResource(
                R.id.widget_play, d.showPause ? R.drawable.ic_widget_pause : R.drawable.ic_widget_play);
        v.setContentDescription(
                R.id.widget_play,
                c.getString(d.showPause ? R.string.widget_pause : R.string.widget_play));
        int skip = d.showSkip ? View.VISIBLE : View.GONE;
        v.setViewVisibility(R.id.widget_previous, skip);
        v.setViewVisibility(R.id.widget_next, skip);
        bindPlayerClicks(c, v, d);
    }

    private static String subtitle(Context c, WidgetSnapshot s, WidgetDisplay d) {
        if (d.subtitle == WidgetDisplay.SUB_EMPTY) {
            return c.getString(R.string.widget_empty);
        }
        if (d.subtitle == WidgetDisplay.SUB_TAP_TO_RESUME) {
            return c.getString(R.string.widget_tap_to_resume);
        }
        return s.artist;
    }

    private static void bindPlayerClicks(Context c, RemoteViews v, WidgetDisplay d) {
        // A null launch order: tapping the cover or the title only opens the app.
        PendingIntent open = WidgetActions.openApp(c, null);
        v.setOnClickPendingIntent(R.id.widget_root, open);
        v.setOnClickPendingIntent(R.id.widget_art, open);
        v.setOnClickPendingIntent(R.id.widget_title, open);
        v.setOnClickPendingIntent(R.id.widget_subtitle, open);
        v.setOnClickPendingIntent(R.id.widget_play, playIntent(c, d));
        if (d.showSkip) {
            v.setOnClickPendingIntent(R.id.widget_previous, WidgetActions.broadcast(c, "previous"));
            v.setOnClickPendingIntent(R.id.widget_next, WidgetActions.broadcast(c, "next"));
        }
    }

    private static PendingIntent playIntent(Context c, WidgetDisplay d) {
        switch (d.playTarget) {
            case BROADCAST:
                return WidgetActions.broadcast(c, d.showPause ? "pause" : "play");
            case OPEN_APP_RESUME:
                return WidgetActions.openApp(c, "play");
            default:
                return WidgetActions.openApp(c, "library");
        }
    }

    private static void bindShortcuts(Context c, RemoteViews v) {
        v.setOnClickPendingIntent(R.id.widget_sc_library, WidgetActions.openApp(c, "library"));
        v.setOnClickPendingIntent(R.id.widget_sc_search, WidgetActions.openApp(c, "search"));
        v.setOnClickPendingIntent(R.id.widget_sc_shuffle, WidgetActions.openApp(c, "shuffle"));
    }
}
