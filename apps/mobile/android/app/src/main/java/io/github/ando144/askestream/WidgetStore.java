package io.github.ando144.askestream;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.util.Log;
import androidx.annotation.Nullable;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import org.json.JSONObject;

/** Remembers the last song so the widget keeps showing it while the app is closed. */
final class WidgetStore {

    private static final String TAG = "WidgetStore";
    private static final String PREFS = "aske_widget";
    private static final int MAX_ART_PX = 256;
    private static final int JPEG_QUALITY = 85;

    /** True while the web app's plugin is loaded; set by the widget plugin. */
    static volatile boolean appAlive;

    private WidgetStore() {}

    static void saveNowPlaying(Context c, @Nullable JSONObject info) {
        if (info == null || "radio".equals(info.optString("kind", "track"))) return;
        prefs(c)
                .edit()
                .putString("title", info.optString("title", ""))
                .putString("artist", info.optString("artist", ""))
                .apply();
        String artwork = info.optString("artwork", "");
        Bitmap art = artwork.isEmpty() ? null : decodeDataUrl(artwork);
        if (art == null) deleteArt(c);
        else writeArt(c, art);
    }

    static void savePlaying(Context c, boolean playing) {
        prefs(c).edit().putBoolean("playing", playing).apply();
    }

    static void setNeedsOpen(Context c, boolean value) {
        prefs(c).edit().putBoolean("needs_open", value).apply();
    }

    static WidgetSnapshot snapshot(Context c) {
        SharedPreferences p = prefs(c);
        String title = p.getString("title", "");
        return new WidgetSnapshot(
                title,
                p.getString("artist", ""),
                !title.isEmpty(),
                p.getBoolean("playing", false),
                appAlive,
                p.getBoolean("needs_open", false),
                artFile(c).exists());
    }

    @Nullable
    static Bitmap loadArt(Context c) {
        File file = artFile(c);
        return file.exists() ? BitmapFactory.decodeFile(file.getAbsolutePath()) : null;
    }

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static File artFile(Context c) {
        return new File(new File(c.getFilesDir(), "widget"), "art.jpg");
    }

    private static void deleteArt(Context c) {
        File file = artFile(c);
        if (file.exists() && !file.delete()) Log.w(TAG, "Could not delete the old cover");
    }

    private static void writeArt(Context c, Bitmap art) {
        File file = artFile(c);
        File dir = file.getParentFile();
        if (dir != null && !dir.exists() && !dir.mkdirs()) {
            Log.w(TAG, "Could not create the cover folder");
            return;
        }
        try (FileOutputStream out = new FileOutputStream(file)) {
            art.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, out);
        } catch (IOException e) {
            Log.w(TAG, "Could not save the cover", e);
        }
    }

    @Nullable
    private static Bitmap decodeDataUrl(String dataUrl) {
        int comma = dataUrl.indexOf(',');
        if (comma < 0) return null;
        try {
            byte[] bytes = Base64.decode(dataUrl.substring(comma + 1), Base64.DEFAULT);
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inSampleSize = sampleSize(Math.max(bounds.outWidth, bounds.outHeight));
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        } catch (IllegalArgumentException | OutOfMemoryError e) {
            Log.w(TAG, "Could not decode the cover", e);
            return null;
        }
    }

    private static int sampleSize(int largestSide) {
        int sample = 1;
        while (largestSide / (sample * 2) >= MAX_ART_PX) sample *= 2;
        return sample;
    }
}
