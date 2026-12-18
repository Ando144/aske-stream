package io.github.ando144.askestream;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.support.v4.media.MediaBrowserCompat.MediaItem;
import android.support.v4.media.MediaDescriptionCompat;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import android.util.Base64;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.media.MediaBrowserServiceCompat;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Android Auto entry point. It has its own media session (not the one of the media-session
 * plugin, whose token is private) and only mirrors what the WebView reports: the audio is played
 * by the WebView, this service just shows it in the car and forwards the driver's actions.
 */
public class AskeAutoService extends MediaBrowserServiceCompat implements AutoHub.ServiceListener {

    private static final String TAG = "AskeAuto";
    private static final String ROOT_ID = "root";
    private static final String OPEN_APP_ID = "open_app";
    private static final String ANDROID_AUTO_PACKAGE = "com.google.android.projection.gearhead";
    private static final int MAX_ART_PX = 512;
    private static final long ACTIONS =
            PlaybackStateCompat.ACTION_PLAY
                    | PlaybackStateCompat.ACTION_PAUSE
                    | PlaybackStateCompat.ACTION_PLAY_PAUSE
                    | PlaybackStateCompat.ACTION_STOP
                    | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
                    | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
                    | PlaybackStateCompat.ACTION_SEEK_TO
                    | PlaybackStateCompat.ACTION_PLAY_FROM_MEDIA_ID;

    private static final String CAR_CHANNEL = "car";
    private static final int CAR_NOTIFICATION_ID = 4107;
    private static final long LAUNCH_WAIT_MS = 4000;

    private MediaSessionCompat session;
    private final Handler handler = new Handler(Looper.getMainLooper());
    // One launch attempt per car connection (this service lives as long as the car is bound).
    private boolean launchAttempted;
    private boolean launchFailed;

    @Override
    public void onCreate() {
        super.onCreate();
        session = new MediaSessionCompat(this, "AskeAuto");
        session.setCallback(new CarCallback());
        session.setFlags(
                MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS
                        | MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS);
        setSessionToken(session.getSessionToken());
        session.setActive(true);
        AutoHub hub = AutoHub.get();
        hub.setServiceListener(this);
        refreshMetadata();
        refreshPlayback();
        hub.setConnected(true);
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        AutoHub hub = AutoHub.get();
        hub.setServiceListener(null);
        hub.setConnected(false);
        session.setActive(false);
        session.release();
        super.onDestroy();
    }

    @Nullable
    @Override
    public BrowserRoot onGetRoot(
            @NonNull String clientPackageName, int clientUid, @Nullable Bundle rootHints) {
        // Other media browsers would otherwise list us as a second player (Android 11+ resumption).
        boolean allowed =
                ANDROID_AUTO_PACKAGE.equals(clientPackageName)
                        || getPackageName().equals(clientPackageName);
        return allowed ? new BrowserRoot(ROOT_ID, null) : null;
    }

    @Override
    public void onLoadChildren(
            @NonNull String parentId, @NonNull Result<List<MediaItem>> result) {
        result.sendResult(childrenOf(parentId));
    }

    private List<MediaItem> childrenOf(String parentId) {
        List<MediaItem> items = new ArrayList<>();
        JSONObject tree = AutoHub.get().getTree();
        if (!AutoHub.get().isPluginAlive() || tree == null) {
            requestAppLaunch();
            items.add(openAppItem());
            return items;
        }
        try {
            JSONArray list =
                    ROOT_ID.equals(parentId)
                            ? tree.optJSONArray("root")
                            : childArray(tree, parentId);
            for (int i = 0; list != null && i < list.length(); i++) {
                items.add(toMediaItem(list.getJSONObject(i)));
            }
        } catch (JSONException e) {
            Log.w(TAG, "Malformed tree from the web app", e);
        }
        return items;
    }

    private static JSONArray childArray(JSONObject tree, String parentId) {
        JSONObject children = tree.optJSONObject("children");
        return children == null ? null : children.optJSONArray(parentId);
    }

    /** Tries once to start the app so the WebView (and the library tree) comes alive. */
    private void requestAppLaunch() {
        if (launchAttempted) return;
        launchAttempted = true;
        try {
            startActivity(
                    new Intent(this, MainActivity.class)
                            .addFlags(
                                    Intent.FLAG_ACTIVITY_NEW_TASK
                                            | Intent.FLAG_ACTIVITY_NO_ANIMATION));
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not start the app from the car", e);
        }
        handler.postDelayed(this::onLaunchTimeout, LAUNCH_WAIT_MS);
    }

    private void onLaunchTimeout() {
        if (AutoHub.get().isPluginAlive()) return;
        launchFailed = true;
        notifyChildrenChanged(ROOT_ID);
        showOpenAppNotification();
    }

    private void showOpenAppNotification() {
        boolean allowed =
                Build.VERSION.SDK_INT < 33
                        || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                                == PackageManager.PERMISSION_GRANTED;
        if (!allowed) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CAR_CHANNEL) == null) {
            nm.createNotificationChannel(
                    new NotificationChannel(
                            CAR_CHANNEL,
                            getString(R.string.auto_channel),
                            NotificationManager.IMPORTANCE_HIGH));
        }
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent tap =
                PendingIntent.getActivity(
                        this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder builder =
                new NotificationCompat.Builder(this, CAR_CHANNEL)
                        .setSmallIcon(R.drawable.ic_stat_download)
                        .setContentTitle(getString(R.string.app_name))
                        .setContentText(getString(R.string.auto_notification))
                        .setContentIntent(tap)
                        .setAutoCancel(true);
        NotificationManagerCompat.from(this).notify(CAR_NOTIFICATION_ID, builder.build());
    }

    private MediaItem openAppItem() {
        MediaDescriptionCompat.Builder builder =
                new MediaDescriptionCompat.Builder()
                        .setMediaId(OPEN_APP_ID)
                        .setTitle(
                                getString(
                                        launchFailed
                                                ? R.string.auto_open_app
                                                : R.string.auto_opening));
        if (launchFailed) builder.setSubtitle(getString(R.string.auto_open_app_hint));
        MediaDescriptionCompat description = builder.build();
        // Neither browsable nor playable: it is only a message.
        return new MediaItem(description, 0);
    }

    private static MediaItem toMediaItem(JSONObject json) throws JSONException {
        MediaDescriptionCompat.Builder builder =
                new MediaDescriptionCompat.Builder()
                        .setMediaId(json.getString("id"))
                        .setTitle(json.getString("title"));
        String subtitle = json.optString("subtitle", "");
        if (!subtitle.isEmpty()) builder.setSubtitle(subtitle);
        int flag =
                json.optBoolean("playable")
                        ? MediaItem.FLAG_PLAYABLE
                        : MediaItem.FLAG_BROWSABLE;
        return new MediaItem(builder.build(), flag);
    }

    @Override
    public void onTreeChanged() {
        notifyChildrenChanged(ROOT_ID);
        JSONObject tree = AutoHub.get().getTree();
        JSONObject children = tree == null ? null : tree.optJSONObject("children");
        if (children == null) return;
        java.util.Iterator<String> keys = children.keys();
        while (keys.hasNext()) notifyChildrenChanged(keys.next());
    }

    @Override
    public void onPluginAliveChanged() {
        notifyChildrenChanged(ROOT_ID);
        refreshMetadata();
        refreshPlayback();
    }

    @Override
    public void onNowPlayingChanged() {
        refreshMetadata();
    }

    @Override
    public void onPlaybackChanged() {
        refreshPlayback();
    }

    private void refreshMetadata() {
        JSONObject info = AutoHub.get().getNowPlaying();
        if (info == null) {
            session.setMetadata(null);
            return;
        }
        MediaMetadataCompat.Builder meta =
                new MediaMetadataCompat.Builder()
                        .putString(MediaMetadataCompat.METADATA_KEY_TITLE, info.optString("title"))
                        .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, info.optString("artist"))
                        .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, info.optString("album"))
                        .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, info.optLong("durationMs"));
        Bitmap art = decodeDataUrl(info.optString("artwork", ""));
        if (art != null) meta.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art);
        session.setMetadata(meta.build());
    }

    private void refreshPlayback() {
        JSONObject p = AutoHub.get().getPlayback();
        int state = PlaybackStateCompat.STATE_NONE;
        long position = 0;
        float speed = 1f;
        if (p != null) {
            String name = p.optString("state", "none");
            if ("playing".equals(name)) state = PlaybackStateCompat.STATE_PLAYING;
            else if ("paused".equals(name)) state = PlaybackStateCompat.STATE_PAUSED;
            position = p.optLong("positionMs", 0);
            speed = (float) p.optDouble("speed", 1.0);
        }
        session.setPlaybackState(
                new PlaybackStateCompat.Builder()
                        .setActions(ACTIONS)
                        .setState(state, position, speed)
                        .build());
    }

    /** Decodes "data:image/jpeg;base64,..." to a bitmap of at most 512 px; null if it fails. */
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

    /** Forwards the driver's buttons to the web app, which owns the real player. */
    private static final class CarCallback extends MediaSessionCompat.Callback {

        @Override
        public void onPlay() {
            send("play", null, null);
        }

        @Override
        public void onPause() {
            send("pause", null, null);
        }

        @Override
        public void onStop() {
            send("stop", null, null);
        }

        @Override
        public void onSkipToNext() {
            send("next", null, null);
        }

        @Override
        public void onSkipToPrevious() {
            send("previous", null, null);
        }

        @Override
        public void onSeekTo(long positionMs) {
            send("seek", positionMs, null);
        }

        @Override
        public void onPlayFromMediaId(String mediaId, Bundle extras) {
            send("playItem", null, mediaId);
        }

        private static void send(String action, Long positionMs, String mediaId) {
            try {
                JSONObject json = new JSONObject().put("action", action);
                if (positionMs != null) json.put("positionMs", positionMs);
                if (mediaId != null) json.put("mediaId", mediaId);
                AutoHub.get().dispatch(json);
            } catch (JSONException e) {
                Log.w(TAG, "Could not build the action " + action, e);
            }
        }
    }
}
