package io.github.ando144.askestream;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the notification jobs need while the app is closed: the configuration the web app sent and
 * the keys already notified or seen inside the app.
 */
final class NoticeStore {

    private static final String TAG = "AskeNotices";
    private static final String PREFS = "aske_notices";
    private static final String CONFIG = "config";
    private static final String HANDLED = "handled";

    private NoticeStore() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void saveConfig(Context context, JSONObject config) {
        prefs(context).edit().putString(CONFIG, config.toString()).apply();
    }

    /** The saved configuration; everything is off when there is none. */
    static JSONObject config(Context context) {
        try {
            return new JSONObject(prefs(context).getString(CONFIG, "{}"));
        } catch (JSONException e) {
            Log.w(TAG, "Unreadable notification settings", e);
            return new JSONObject();
        }
    }

    static Set<String> playMonths(JSONObject config) {
        Set<String> months = new HashSet<>();
        JSONArray array = config.optJSONArray("playMonths");
        for (int i = 0; array != null && i < array.length(); i++) months.add(array.optString(i));
        return months;
    }

    /** A copy: the set SharedPreferences returns must not be changed. */
    static synchronized Set<String> handled(Context context) {
        return new HashSet<>(prefs(context).getStringSet(HANDLED, new HashSet<>()));
    }

    static synchronized void markHandled(Context context, String key) {
        Set<String> keys = handled(context);
        if (keys.add(key)) prefs(context).edit().putStringSet(HANDLED, keys).apply();
    }
}
