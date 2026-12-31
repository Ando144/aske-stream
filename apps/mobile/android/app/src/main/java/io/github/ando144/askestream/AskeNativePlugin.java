package io.github.ando144.askestream;

import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.Log;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Small native helpers the web app cannot do by itself:
 *
 *  - keepAwake: while music plays with the screen off, keep the CPU and Wi-Fi
 *    awake so streaming does not stall (the media notification itself is run
 *    by the media-session plugin's foreground service).
 *  - watchInterruption: tell the web app when the app that cut the music stops.
 *  - becomingNoisy: tell the web app that the headphones were unplugged.
 *  - shareText, shareImage: Android's share menu (the WebView has no navigator.share).
 *  - in-app updates: download the new APK from GitHub Releases and open
 *    Android's installer. Android always asks the user to confirm, and only
 *    accepts an update signed with the same key as the installed app.
 */
@CapacitorPlugin(name = "AskeNative")
public class AskeNativePlugin extends Plugin {

    private static final String TAG = "AskeNative";
    private static final int MAX_SHARE_CHARS = 2_000;
    private static final String UPDATE_DIR = "updates";
    private static final long MAX_APK_BYTES = 200L * 1024 * 1024;

    private static final long RELEASE_DELAY_MS = 10_000L;
    private static final long WAKE_LOCK_TIMEOUT_MS = 30L * 60 * 1000;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable releaseTask = this::onMusicIdle;
    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile boolean downloading = false;
    /* Only touched on the main thread. */
    private InterruptionWatcher interruptionWatcher;
    /** True from keepAwake(playing: true) until the delayed release. */
    private boolean musicOn = false;
    private boolean noisyRegistered = false;
    private boolean destroyed = false;

    private final BroadcastReceiver noisyReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            onBecomingNoisy();
        }
    };

    /* ------------------------------ app info ------------------------------ */

    @PluginMethod
    public void appInfo(PluginCall call) {
        try {
            Context ctx = getContext();
            PackageInfo info = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            JSObject ret = new JSObject();
            ret.put("version", info.versionName);
            ret.put("build", Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode);
            ret.put("canInstallUpdates", canInstall());
            ret.put("androidVersion", Build.VERSION.RELEASE);
            // Processor types, to pick the right APK of a release (arm64 or the older armv7).
            ret.put("abis", new com.getcapacitor.JSArray(java.util.Arrays.asList(Build.SUPPORTED_ABIS)));
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not read the app version", e);
        }
    }

    /** Free and total space of the phone's internal storage (where the app keeps music). */
    @PluginMethod
    public void storageInfo(PluginCall call) {
        android.os.StatFs fs = new android.os.StatFs(getContext().getFilesDir().getAbsolutePath());
        JSObject ret = new JSObject();
        ret.put("freeBytes", fs.getAvailableBytes());
        ret.put("totalBytes", fs.getTotalBytes());
        call.resolve(ret);
    }

    /* --------------------------- battery saver ---------------------------- */

    /** Whether Android's battery optimisation may pause the app in the background. */
    @PluginMethod
    public void batteryStatus(PluginCall call) {
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        JSObject ret = new JSObject();
        ret.put("unrestricted", pm.isIgnoringBatteryOptimizations(getContext().getPackageName()));
        ret.put("powerSave", pm.isPowerSaveMode());
        ret.put("charging", isCharging());
        call.resolve(ret);
    }

    /** True while the phone is plugged in (read from the sticky battery broadcast, no permission). */
    private boolean isCharging() {
        Intent battery = getContext().registerReceiver(null, new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (battery == null) return false;
        return battery.getIntExtra(android.os.BatteryManager.EXTRA_PLUGGED, 0) != 0;
    }

    /** Shows Android's own "Let the app always run in the background?" question. */
    @PluginMethod
    public void requestBatteryExemption(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
            } catch (Exception ignored) {
                // nothing else to open
            }
        }
        call.resolve();
    }

    /* ------------------------------ keep awake ---------------------------- */

    @PluginMethod
    public void keepAwake(PluginCall call) {
        boolean playing = Boolean.TRUE.equals(call.getBoolean("playing", false));
        boolean streaming = Boolean.TRUE.equals(call.getBoolean("streaming", true));
        mainHandler.removeCallbacks(releaseTask);
        if (playing) {
            acquireLocks(streaming);
            mainHandler.post(() -> {
                musicOn = true;
                syncNoisyReceiver();
            });
        } else {
            // Delayed so a quick pause/resume does not churn the locks and
            // so it does not depend on JS timers, which freeze in background.
            mainHandler.postDelayed(releaseTask, RELEASE_DELAY_MS);
        }
        call.resolve();
    }

    private synchronized void acquireLocks(boolean streaming) {
        Context ctx = getContext().getApplicationContext();
        if (wakeLock == null) {
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AskeStream:playback");
            wakeLock.setReferenceCounted(false);
        }
        // Safety net: a forgotten lock is released after 30 minutes anyway;
        // every keepAwake(playing: true) renews it.
        wakeLock.acquire(WAKE_LOCK_TIMEOUT_MS);
        if (streaming) {
            acquireWifiLock(ctx);
        } else if (wifiLock != null && wifiLock.isHeld()) {
            wifiLock.release();
        }
    }

    private void acquireWifiLock(Context ctx) {
        if (wifiLock == null) {
            WifiManager wm = (WifiManager) ctx.getSystemService(Context.WIFI_SERVICE);
            wifiLock = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "AskeStream:streaming");
            wifiLock.setReferenceCounted(false);
        }
        if (!wifiLock.isHeld()) wifiLock.acquire();
    }

    private synchronized void releaseLocks() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        if (wifiLock != null && wifiLock.isHeld()) wifiLock.release();
    }

    private void onMusicIdle() {
        musicOn = false;
        releaseLocks();
        syncNoisyReceiver();
    }

    /* --------------------------- interruptions ---------------------------- */

    /** While active, sends "interruptionEnded" once the other app has stopped sounding. */
    @PluginMethod
    public void watchInterruption(PluginCall call) {
        boolean active = Boolean.TRUE.equals(call.getBoolean("active", false));
        mainHandler.post(() -> {
            if (!active) {
                stopWatchingInterruption();
            } else if (!destroyed) {
                if (interruptionWatcher == null) {
                    interruptionWatcher = new InterruptionWatcher(getContext(), this::onWatchFinished);
                }
                interruptionWatcher.start();
            }
            syncNoisyReceiver();
            call.resolve();
        });
    }

    private void stopWatchingInterruption() {
        if (interruptionWatcher != null) interruptionWatcher.stop();
    }

    private void onWatchFinished(boolean ended) {
        if (ended) {
            // The web app is about to play again: keep listening for the headphones meanwhile.
            musicOn = true;
            mainHandler.removeCallbacks(releaseTask);
            mainHandler.postDelayed(releaseTask, RELEASE_DELAY_MS);
            notifyListeners("interruptionEnded", new JSObject());
        }
        syncNoisyReceiver();
    }

    /** Headphones unplugged: never carry on through the speaker. */
    private void onBecomingNoisy() {
        stopWatchingInterruption();
        notifyListeners("becomingNoisy", new JSObject());
        syncNoisyReceiver();
    }

    /** One receiver at most, only while music plays or a cut is being watched. */
    private void syncNoisyReceiver() {
        boolean watching = interruptionWatcher != null && interruptionWatcher.isWatching();
        boolean wanted = !destroyed && (musicOn || watching);
        if (wanted == noisyRegistered) return;
        noisyRegistered = wanted;
        Context ctx = getContext().getApplicationContext();
        if (wanted) {
            ContextCompat.registerReceiver(
                ctx,
                noisyReceiver,
                new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),
                ContextCompat.RECEIVER_NOT_EXPORTED
            );
        } else {
            ctx.unregisterReceiver(noisyReceiver);
        }
    }

    @Override
    protected void handleOnDestroy() {
        destroyed = true;
        stopWatchingInterruption();
        syncNoisyReceiver();
        mainHandler.removeCallbacks(releaseTask);
        releaseLocks();
        executor.shutdownNow();
    }

    /* ----------------------------- text files ----------------------------- */

    /** Saves a text file made by the web app (Downloads, or the share sheet before Android 10). */
    @PluginMethod
    public void saveTextFile(PluginCall call) {
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType");
        String text = call.getString("text");
        String invalid = TextFileSaver.invalidReason(fileName, mimeType, text);
        if (invalid != null) {
            call.reject(invalid, invalid);
            return;
        }
        TextFileSaver saver = new TextFileSaver(getContext());
        executor.execute(() -> saver.save(call, fileName, mimeType, text));
    }

    /* ------------------------------ sharing ------------------------------- */

    /** Opens the share menu with a text. Aske itself is left out of it. */
    @PluginMethod
    public void shareText(PluginCall call) {
        String text = call.getString("text");
        if (text == null || text.trim().isEmpty() || text.length() > MAX_SHARE_CHARS) {
            call.reject("The text to share is empty or too long", "invalid");
            return;
        }
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("text/plain");
        send.putExtra(Intent.EXTRA_TEXT, text);
        Intent chooser = Intent.createChooser(send, null);
        ComponentName self = new ComponentName(getContext(), MainActivity.class);
        chooser.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[] { self });
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        mainHandler.post(() -> {
            try {
                getContext().startActivity(chooser);
                call.resolve();
            } catch (RuntimeException e) {
                Log.e(TAG, "Could not open the share sheet", e);
                call.reject("Could not open the share sheet", "share_failed", e);
            }
        });
    }

    /** Opens the share menu with a PNG (base64). Not on the executor: a download may hold it. */
    @PluginMethod
    public void shareImage(PluginCall call) {
        new ImageSharer(getContext()).share(call, call.getString("base64"), call.getString("fileName"));
    }

    /* ------------------------------ updates ------------------------------- */

    private boolean canInstall() {
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    /** Downloads an APK (https only) into the app's private cache, reporting progress. */
    @PluginMethod
    public void downloadUpdate(PluginCall call) {
        String url = call.getString("url");
        String version = call.getString("version", "new");
        if (url == null || !url.startsWith("https://")) {
            call.reject("The update address must start with https://", "bad_url");
            return;
        }
        if (downloading) {
            call.reject("An update is already downloading", "busy");
            return;
        }
        downloading = true;
        executor.execute(() -> {
            File dir = new File(getContext().getCacheDir(), UPDATE_DIR);
            File part = new File(dir, "download.part");
            File apk = new File(dir, "aske-stream-" + version.replaceAll("[^0-9A-Za-z._-]", "") + ".apk");
            HttpURLConnection conn = null;
            try {
                deleteRecursive(dir);
                if (!dir.mkdirs() && !dir.isDirectory()) throw new Exception("Cannot create " + dir);
                conn = open(url);
                long total = conn.getContentLengthLong();
                if (total > MAX_APK_BYTES) throw new Exception("The file is too big to be an update");
                long received = 0;
                long lastReport = 0;
                try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                        received += n;
                        if (received > MAX_APK_BYTES) throw new Exception("The file is too big to be an update");
                        long now = System.currentTimeMillis();
                        if (now - lastReport > 250) {
                            lastReport = now;
                            JSObject p = new JSObject();
                            p.put("received", received);
                            p.put("total", total);
                            notifyListeners("updateProgress", p);
                        }
                    }
                }
                if (!part.renameTo(apk)) throw new Exception("Could not save the update");
                JSObject ret = new JSObject();
                ret.put("path", apk.getAbsolutePath());
                ret.put("bytes", received);
                call.resolve(ret);
            } catch (Exception e) {
                part.delete();
                call.reject("Download failed: " + e.getMessage(), "download_failed", e);
            } finally {
                if (conn != null) conn.disconnect();
                downloading = false;
            }
        });
    }

    /** GitHub sends release files through a redirect to another https host. */
    private HttpURLConnection open(String url) throws Exception {
        String current = url;
        for (int i = 0; i < 6; i++) {
            HttpURLConnection c = (HttpURLConnection) new URL(current).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(20_000);
            c.setReadTimeout(60_000);
            c.setRequestProperty("User-Agent", "AskeStream-Android");
            c.setRequestProperty("Accept", "application/octet-stream");
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String next = c.getHeaderField("Location");
                c.disconnect();
                if (next == null) throw new Exception("Bad redirect");
                current = new URL(new URL(current), next).toString();
                if (!current.startsWith("https://")) throw new Exception("Insecure redirect");
                continue;
            }
            if (code != 200) {
                c.disconnect();
                throw new Exception("HTTP " + code);
            }
            return c;
        }
        throw new Exception("Too many redirects");
    }

    /** Opens Android's installer for a downloaded update. */
    @PluginMethod
    public void installUpdate(PluginCall call) {
        String path = call.getString("path");
        File apk = path == null ? null : new File(path);
        File dir = new File(getContext().getCacheDir(), UPDATE_DIR);
        if (apk == null || !apk.isFile() || !dir.equals(apk.getParentFile())) {
            call.reject("The downloaded update was not found", "missing");
            return;
        }
        if (!canInstall()) {
            call.reject("Installing updates is not allowed yet", "needs_permission");
            return;
        }
        Context ctx = getContext();
        Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open the installer", "installer", e);
        }
    }

    /** Opens the system screen "Install unknown apps" for this app. */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open settings", e);
        }
    }

    private static void deleteRecursive(File f) {
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) for (File c : children) deleteRecursive(c);
        }
        f.delete();
    }
}
