package io.github.ando144.askestream;

import android.content.ClipData;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.Log;
import androidx.core.content.FileProvider;
import com.getcapacitor.PluginCall;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Opens Android's share menu with a PNG made by the web app. Aske itself is left out of it. */
final class ImageSharer {

    private static final String TAG = "ImageSharer";
    private static final String SHARE_DIR = "shared";
    private static final int MAX_BYTES = 8 * 1024 * 1024;
    private static final int MAX_BASE64_CHARS = (MAX_BYTES + 2) / 3 * 4;
    private static final int MAX_NAME_CHARS = 80;
    private static final String EXTENSION = ".png";

    private final Context context;

    ImageSharer(Context context) {
        this.context = context;
    }

    void share(PluginCall call, String base64, String fileName) {
        if (base64 == null || base64.isEmpty() || base64.length() > MAX_BASE64_CHARS) {
            call.reject("The image to share is empty or too big", "invalid");
            return;
        }
        try {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            if (bytes.length == 0 || bytes.length > MAX_BYTES) {
                call.reject("The image to share is empty or too big", "invalid");
                return;
            }
            openChooser(call, writeToCache(safeName(fileName), bytes));
        } catch (IOException | IllegalArgumentException e) {
            Log.e(TAG, "Could not prepare the image to share", e);
            call.reject("Could not prepare the image", "share_failed", e);
        }
    }

    private static String safeName(String fileName) {
        String name = fileName == null ? "" : fileName.replaceAll("[^0-9A-Za-z._-]", "_").replaceAll("^\\.+", "");
        if (name.endsWith(EXTENSION)) name = name.substring(0, name.length() - EXTENSION.length());
        if (name.length() > MAX_NAME_CHARS) name = name.substring(0, MAX_NAME_CHARS);
        return (name.isEmpty() ? "aske" : name) + EXTENSION;
    }

    /** The previous image is removed now: it had to outlive its share sheet. */
    private File writeToCache(String fileName, byte[] bytes) throws IOException {
        File dir = new File(context.getCacheDir(), SHARE_DIR);
        if (!dir.mkdirs() && !dir.isDirectory()) throw new IOException("Cannot create " + dir);
        File[] old = dir.listFiles();
        if (old != null) {
            for (File file : old) {
                if (!file.delete()) Log.w(TAG, "Could not delete old image " + file.getName());
            }
        }
        File file = new File(dir, fileName);
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        return file;
    }

    private void openChooser(PluginCall call, File file) {
        Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("image/png");
        send.putExtra(Intent.EXTRA_STREAM, uri);
        // ClipData is what carries the read grant through the chooser to the chosen app.
        send.setClipData(ClipData.newRawUri(file.getName(), uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = Intent.createChooser(send, null);
        ComponentName self = new ComponentName(context, MainActivity.class);
        chooser.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[] { self });
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                context.startActivity(chooser);
                call.resolve();
            } catch (RuntimeException e) {
                Log.e(TAG, "Could not open the share sheet", e);
                call.reject("Could not open the share sheet", "share_failed", e);
            }
        });
    }
}
