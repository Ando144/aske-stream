package io.github.ando144.askestream;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Which YouTube player clients yt-dlp tries, in order, when the default one stops working. */
final class PlayerClients {

    private static final String PREFS = "aske_downloader";
    private static final String KEY_LAST_GOOD = "last_player_client";
    /** Matches the "YouTube changed" hints in apps/web/src/downloads/errors.ts. */
    private static final String[] CHANGED_HINTS = {
        "unable to extract", "nsig", "signature", "sign in to confirm", "http error 403",
        "requested format is not available", "failed to extract any player response", "po token",
    };
    private static final String[] UNAVAILABLE_HINTS = {
        "private video", "unavailable", "removed", "copyright", "not available in your country",
    };
    private static final String[] FALLBACKS = { "tv", "web_safari", "mweb", "android_vr" };

    private PlayerClients() {}

    /** A null entry means yt-dlp's own default; the last client that worked goes first. */
    static List<String> order(String lastGood) {
        List<String> list = new ArrayList<>();
        if (lastGood != null && !lastGood.isEmpty()) list.add(lastGood);
        if (!list.contains(null)) list.add(null);
        for (String client : FALLBACKS) if (!list.contains(client)) list.add(client);
        return list;
    }

    /** True when another client may help: YouTube changed, and the video itself is fine. */
    static boolean worthRetrying(String errorLine) {
        if (errorLine == null) return false;
        String m = errorLine.toLowerCase(Locale.ROOT);
        for (String hint : UNAVAILABLE_HINTS) if (m.contains(hint)) return false;
        for (String hint : CHANGED_HINTS) if (m.contains(hint)) return true;
        return false;
    }

    static String lastGood(Context ctx) {
        return prefs(ctx).getString(KEY_LAST_GOOD, null);
    }

    /** Remembers the client that worked; the default (null) clears the choice. */
    static void saveLastGood(Context ctx, String client) {
        SharedPreferences.Editor edit = prefs(ctx).edit();
        if (client == null) edit.remove(KEY_LAST_GOOD);
        else edit.putString(KEY_LAST_GOOD, client);
        edit.apply();
    }

    static String label(String client) {
        return client == null ? "default" : client;
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
