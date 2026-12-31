package io.github.ando144.askestream;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.Arrays;
import java.util.List;
import org.json.JSONObject;

/**
 * Notifications about a new version or a ready Recap: saves what the web app sends, keeps the daily
 * jobs in step and hands over the tapped notification.
 */
@CapacitorPlugin(
        name = "AskeNotices",
        permissions = {
            @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS})
        })
public class NoticesPlugin extends Plugin {

    private static final List<String> TARGETS =
            Arrays.asList("update", "recap-month", "recap-year");

    /** Destination of the notification that opened the app, kept until the web app asks. */
    private String pending;

    @Override
    public void load() {
        pending = consumeTarget(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String target = consumeTarget(intent);
        if (target == null) return;
        JSObject data = new JSObject();
        data.put("target", target);
        // Retained: the tap is not lost if the web app is not listening yet.
        notifyListeners("open", data, true);
    }

    @PluginMethod
    public void configure(PluginCall call) {
        JSObject config = call.getObject("config");
        if (config == null) {
            call.reject("Missing notification settings");
            return;
        }
        NoticeStore.saveConfig(getContext(), config);
        NoticeJobService.schedule(getContext(), config);
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        resolveGranted(call);
    }

    @PluginMethod
    public void request(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            resolveGranted(call);
            return;
        }
        requestPermissionForAlias("notifications", call, "requestResult");
    }

    @PermissionCallback
    private void requestResult(PluginCall call) {
        resolveGranted(call);
    }

    @PluginMethod
    public void markSeen(PluginCall call) {
        String key = call.getString("key");
        if (key == null || key.isEmpty()) {
            call.reject("Missing key");
            return;
        }
        NoticeStore.markHandled(getContext(), key);
        call.resolve();
    }

    /** Resolves {target: string | null} and forgets it. */
    @PluginMethod
    public void takePending(PluginCall call) {
        JSObject ret = new JSObject();
        // JSONObject.NULL keeps the key: put(key, null) would drop it.
        ret.put("target", pending == null ? JSONObject.NULL : pending);
        pending = null;
        call.resolve(ret);
    }

    private void resolveGranted(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", NoticeJobService.allowed(getContext()));
        call.resolve(ret);
    }

    /** The destination in the intent (or null), marking the intent as already handled. */
    private String consumeTarget(Intent intent) {
        if (intent == null) return null;
        String target = intent.getStringExtra(NoticeJobService.EXTRA_TARGET);
        if (target == null) return null;
        // So that recreating the activity does not repeat it.
        intent.removeExtra(NoticeJobService.EXTRA_TARGET);
        // Reopening from "recent apps" replays the original intent: that is not a new tap.
        boolean replayed = (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        return replayed || !TARGETS.contains(target) ? null : target;
    }
}
