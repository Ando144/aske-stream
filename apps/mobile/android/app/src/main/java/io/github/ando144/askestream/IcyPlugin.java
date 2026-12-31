package io.github.ando144.askestream;

import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Tells the web app what a radio station is playing: its audio element cannot read that. */
@CapacitorPlugin(name = "AskeIcy")
public class IcyPlugin extends Plugin {

    private static final String TAG = "AskeIcy";

    /** A single thread: one station read at a time. */
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void read(PluginCall call) {
        String url = call.getString("url");
        if (!IcyReader.isWebAddress(url)) {
            call.reject("The station address must start with http:// or https://", "bad_url");
            return;
        }
        executor.execute(() -> {
            try {
                IcyReader.Result result = IcyReader.read(url);
                JSObject ret = new JSObject();
                ret.put("supported", result.supported);
                ret.put("title", result.title == null ? JSObject.NULL : result.title);
                call.resolve(ret);
            } catch (IOException | RuntimeException e) {
                Log.w(TAG, "Could not read what the station is playing", e);
                call.reject("Could not read what the station is playing", "read_failed", e);
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
    }
}
