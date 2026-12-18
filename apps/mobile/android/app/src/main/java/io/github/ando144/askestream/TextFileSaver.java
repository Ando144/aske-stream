package io.github.ando144.askestream;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Log;
import androidx.annotation.RequiresApi;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Hands a text file made by the web app to the user: into Downloads on Android 10+,
 * through the system share sheet on older versions (Downloads needs a permission there).
 */
final class TextFileSaver {

    private static final String TAG = "TextFileSaver";
    private static final String EXPORT_DIR = "exports";
    private static final int MAX_CHARS = 2_000_000;
    private static final int MAX_NAME_CHARS = 120;
    private static final long EXPORT_MAX_AGE_MS = 60L * 60 * 1000;

    private final Context context;

    TextFileSaver(Context context) {
        this.context = context;
    }

    /** The reason the arguments are unacceptable, or null if they are fine. */
    static String invalidReason(String fileName, String mimeType, String text) {
        if (fileName == null || fileName.trim().isEmpty() || fileName.length() > MAX_NAME_CHARS) return "bad_name";
        if (fileName.contains("/") || fileName.equals(".") || fileName.equals("..")) return "bad_name";
        if (mimeType == null || !mimeType.matches("[\\w.+-]+/[\\w.+-]+")) return "bad_mime";
        if (text == null) return "bad_text";
        if (text.length() > MAX_CHARS) return "too_big";
        return null;
    }

    void save(PluginCall call, String fileName, String mimeType, String text) {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                resolve(call, "downloads", saveToDownloads(fileName, mimeType, bytes));
            } else {
                share(call, fileName, mimeType, writeToCache(fileName, bytes));
            }
        } catch (Exception e) {
            Log.e(TAG, "Could not save " + fileName, e);
            call.reject("Could not save the file", "save_failed", e);
        }
    }

    /** Returns the final name: MediaStore renames the file if one with this name exists. */
    @RequiresApi(29)
    private String saveToDownloads(String fileName, String mimeType, byte[] bytes) throws IOException {
        ContentResolver resolver = context.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("MediaStore refused the new file");
        try {
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new IOException("MediaStore gave no output stream");
                out.write(bytes);
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            if (resolver.update(uri, done, null, null) != 1) throw new IOException("Could not publish the file");
        } catch (IOException | RuntimeException e) {
            discard(resolver, uri, e);
            throw e;
        }
        return displayName(resolver, uri, fileName);
    }

    private void discard(ContentResolver resolver, Uri uri, Exception cause) {
        try {
            resolver.delete(uri, null, null);
        } catch (RuntimeException cleanupError) {
            cause.addSuppressed(cleanupError);
        }
    }

    private String displayName(ContentResolver resolver, Uri uri, String fallback) {
        String[] columns = {MediaStore.MediaColumns.DISPLAY_NAME};
        try (Cursor cursor = resolver.query(uri, columns, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) return cursor.getString(0);
        } catch (RuntimeException e) {
            // The file is already saved: failing here would make the user save it twice.
            Log.e(TAG, "Could not read the final file name", e);
        }
        return fallback;
    }

    private File writeToCache(String fileName, byte[] bytes) throws IOException {
        File dir = new File(context.getCacheDir(), EXPORT_DIR);
        if (!dir.mkdirs() && !dir.isDirectory()) throw new IOException("Cannot create " + dir);
        deleteOldExports(dir);
        File file = new File(dir, fileName);
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        return file;
    }

    /** Shared files must outlive the share sheet, so they are removed on the next export instead. */
    private static void deleteOldExports(File dir) {
        File[] files = dir.listFiles();
        if (files == null) return;
        long limit = System.currentTimeMillis() - EXPORT_MAX_AGE_MS;
        for (File old : files) {
            if (old.isFile() && old.lastModified() < limit && !old.delete()) {
                Log.w(TAG, "Could not delete old export " + old.getName());
            }
        }
    }

    private void share(PluginCall call, String fileName, String mimeType, File file) {
        Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType(mimeType);
        send.putExtra(Intent.EXTRA_STREAM, uri);
        // ClipData is what carries the read grant through the chooser to the chosen app.
        send.setClipData(ClipData.newRawUri(fileName, uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = Intent.createChooser(send, null);
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                context.startActivity(chooser);
                resolve(call, "shared", fileName);
            } catch (RuntimeException e) {
                Log.e(TAG, "Could not open the share sheet", e);
                call.reject("Could not open the share sheet", "share_failed", e);
            }
        });
    }

    private static void resolve(PluginCall call, String where, String fileName) {
        JSObject ret = new JSObject();
        ret.put("where", where);
        ret.put("fileName", fileName);
        call.resolve(ret);
    }
}
