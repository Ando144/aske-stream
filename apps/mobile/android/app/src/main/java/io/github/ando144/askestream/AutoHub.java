package io.github.ando144.askestream;

import android.os.Handler;
import android.os.Looper;
import java.util.concurrent.CopyOnWriteArrayList;
import org.json.JSONObject;

/**
 * Meeting point between the Capacitor plugin and the Android Auto service. Both live in the same
 * process, so a singleton with listeners is enough (no AIDL, no broadcasts). Everything runs on
 * the main thread.
 */
final class AutoHub {

    /** The car side: told when something it shows has changed. */
    interface ServiceListener {
        void onTreeChanged();

        void onNowPlayingChanged();

        void onPlaybackChanged();

        void onPluginAliveChanged();
    }

    /** The web side: receives what the driver does and whether the car is connected. */
    interface PluginListener {
        void onAction(JSONObject action);

        void onConnection(boolean connected);
    }

    /** Extra listeners (home-screen widgets) told when anything they paint may have changed. */
    interface Observer {
        void onHubChanged();
    }

    private static final AutoHub INSTANCE = new AutoHub();

    static AutoHub get() {
        return INSTANCE;
    }

    private final Handler main = new Handler(Looper.getMainLooper());

    private final CopyOnWriteArrayList<Observer> observers = new CopyOnWriteArrayList<>();

    private ServiceListener serviceListener;
    private PluginListener pluginListener;

    private JSONObject tree;
    private JSONObject nowPlaying;
    private JSONObject playback;
    private boolean pluginAlive;
    private boolean connected;

    private AutoHub() {}

    JSONObject getTree() {
        return tree;
    }

    JSONObject getNowPlaying() {
        return nowPlaying;
    }

    JSONObject getPlayback() {
        return playback;
    }

    boolean isPluginAlive() {
        return pluginAlive;
    }

    boolean isConnected() {
        return connected;
    }

    void setServiceListener(ServiceListener listener) {
        serviceListener = listener;
    }

    void setPluginListener(PluginListener listener) {
        pluginListener = listener;
    }

    void addObserver(Observer observer) {
        observers.addIfAbsent(observer);
    }

    void removeObserver(Observer observer) {
        observers.remove(observer);
    }

    void setTree(JSONObject value) {
        tree = value;
        post(() -> {
            if (serviceListener != null) serviceListener.onTreeChanged();
        });
    }

    void setNowPlaying(JSONObject value) {
        nowPlaying = value;
        post(() -> {
            if (serviceListener != null) serviceListener.onNowPlayingChanged();
            notifyObservers();
        });
    }

    void setPlayback(JSONObject value) {
        playback = value;
        post(() -> {
            if (serviceListener != null) serviceListener.onPlaybackChanged();
            notifyObservers();
        });
    }

    void setPluginAlive(boolean alive) {
        pluginAlive = alive;
        if (!alive) {
            // A dead WebView has nothing to show: do not leave a stale song in the car.
            tree = null;
            nowPlaying = null;
            playback = null;
        }
        post(() -> {
            if (serviceListener != null) serviceListener.onPluginAliveChanged();
            notifyObservers();
        });
    }

    /** Called by the service when the car connects (service created) or leaves (destroyed). */
    void setConnected(boolean value) {
        connected = value;
        post(() -> {
            if (pluginListener != null) pluginListener.onConnection(value);
        });
    }

    /** A driver action coming from the car, e.g. {"action": "seek", "positionMs": 1000}. */
    void dispatch(JSONObject action) {
        post(() -> {
            if (pluginListener != null) pluginListener.onAction(action);
        });
    }

    private void notifyObservers() {
        for (Observer observer : observers) observer.onHubChanged();
    }

    private void post(Runnable r) {
        if (Looper.myLooper() == Looper.getMainLooper()) r.run();
        else main.post(r);
    }
}
