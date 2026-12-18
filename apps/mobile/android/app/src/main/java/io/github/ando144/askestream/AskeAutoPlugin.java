package io.github.ando144.askestream;

import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Bridge to Android Auto: the web app sends the library tree, the current song and the playback
 * state; the car's buttons come back as "action" events. The playback itself stays in the WebView.
 */
@CapacitorPlugin(name = "AskeAuto")
public class AskeAutoPlugin extends Plugin {

    private static final String TAG = "AskeAuto";

    private final AutoHub.PluginListener listener =
            new AutoHub.PluginListener() {
                @Override
                public void onAction(JSONObject action) {
                    try {
                        notifyListeners("action", JSObject.fromJSONObject(action));
                    } catch (JSONException e) {
                        Log.w(TAG, "Could not forward the car action to the web app", e);
                    }
                }

                @Override
                public void onConnection(boolean connected) {
                    JSObject data = new JSObject();
                    data.put("connected", connected);
                    notifyListeners("connection", data);
                }
            };

    @Override
    public void load() {
        AutoHub hub = AutoHub.get();
        hub.setPluginListener(listener);
        hub.setPluginAlive(true);
    }

    @Override
    protected void handleOnDestroy() {
        AutoHub hub = AutoHub.get();
        hub.setPluginListener(null);
        hub.setPluginAlive(false);
        super.handleOnDestroy();
    }

    @PluginMethod
    public void setTree(PluginCall call) {
        JSObject tree = call.getObject("tree");
        if (tree == null) {
            call.reject("Missing tree");
            return;
        }
        AutoHub.get().setTree(tree);
        call.resolve();
    }

    @PluginMethod
    public void setNowPlaying(PluginCall call) {
        // A null info means "nothing is playing".
        AutoHub.get().setNowPlaying(call.getObject("info"));
        call.resolve();
    }

    @PluginMethod
    public void setPlayback(PluginCall call) {
        JSObject playback = new JSObject();
        playback.put("state", call.getString("state", "none"));
        playback.put("positionMs", call.getLong("positionMs", 0L));
        playback.put("speed", call.getFloat("speed", 1f));
        AutoHub.get().setPlayback(playback);
        call.resolve();
    }
}
