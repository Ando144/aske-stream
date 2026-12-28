package io.github.ando144.askestream;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import android.util.Log;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Study mode with allowed apps: lists the apps to choose from, asks for the two permissions and
 * drives {@link StudyGuardService}. It never records which app is opened.
 */
@CapacitorPlugin(name = "StudyGuard")
public class StudyGuardPlugin extends Plugin {

    private static final String TAG = "StudyGuardPlugin";

    // Reading names and icons takes a while on a phone full of apps.
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @Override
    public void load() {
        StudyGuardService.setListener(
            new StudyGuardService.Listener() {
                @Override
                public void onReturned(String id, String label) {
                    JSObject data = new JSObject();
                    data.put("id", id);
                    data.put("label", label);
                    notifyListeners("guardReturned", data, true);
                }

                @Override
                public void onStopped(String reason) {
                    JSObject data = new JSObject();
                    data.put("reason", reason);
                    notifyListeners("guardStopped", data, true);
                }
            }
        );
    }

    @Override
    protected void handleOnDestroy() {
        // Without the web page nobody would answer the guard.
        StudyGuardService.setListener(null);
        StudyGuardService.stop(getContext(), "closed");
        executor.shutdown();
    }

    @PluginMethod
    public void listApps(PluginCall call) {
        JSArray ids = call.getArray("ids");
        ArrayList<String> only = ids == null ? null : appIds(ids);
        if (ids != null && only == null) {
            call.reject("ids must be a list of app ids");
            return;
        }
        Context ctx = getContext();
        executor.execute(() -> {
            try {
                Set<String> wanted = only == null ? null : new HashSet<>(only);
                JSObject ret = new JSObject();
                ret.put("apps", AppCatalog.list(ctx, wanted));
                call.resolve(ret);
            } catch (RuntimeException e) {
                Log.w(TAG, "Could not list the apps", e);
                call.reject("Could not list the apps", e);
            }
        });
    }

    @PluginMethod
    public void permissions(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("usage", GuardPermissions.usage(getContext()));
        ret.put("overlay", GuardPermissions.overlay(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void openPermission(PluginCall call) {
        String action = settingsAction(call.getString("which"));
        if (action == null) {
            call.reject("which must be usage, overlay or appInfo");
            return;
        }
        Uri self = Uri.parse("package:" + getContext().getPackageName());
        try {
            openSettings(new Intent(action, self));
        } catch (RuntimeException withPackage) {
            // Some phones only offer the whole list of apps.
            try {
                openSettings(new Intent(action));
            } catch (RuntimeException e) {
                Log.w(TAG, "Could not open the settings", e);
                call.reject("Could not open the settings", e);
                return;
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void start(PluginCall call) {
        long endsAt = call.getData().optLong("endsAt");
        JSArray list = call.getArray("allowed");
        ArrayList<String> allowed = list == null ? null : appIds(list);
        if (endsAt <= System.currentTimeMillis() || allowed == null) {
            call.reject("A future endsAt and a list of allowed apps are required", "start_failed");
            return;
        }
        try {
            if (!GuardPermissions.all(getContext())) {
                call.reject("The study guard is missing a permission", "permission");
                return;
            }
            String title = call.getString("title", "");
            String text = call.getString("text", "");
            StudyGuardService.start(getContext(), endsAt, allowed, title, text);
            call.resolve();
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not start the study guard", e);
            call.reject("Could not start the study guard", "start_failed", e);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        StudyGuardService.stop(getContext(), "requested");
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        String stoppedBy = StudyGuardService.stoppedBy();
        JSObject ret = new JSObject();
        ret.put("active", StudyGuardService.isActive());
        ret.put("stoppedBy", stoppedBy == null ? JSObject.NULL : stoppedBy);
        call.resolve(ret);
    }

    @PluginMethod
    public void openApp(PluginCall call) {
        String id = call.getString("id");
        Context ctx = getContext();
        Intent launch = id == null ? null : ctx.getPackageManager().getLaunchIntentForPackage(id);
        if (launch == null) {
            call.reject("The app was not found", "not_found");
            return;
        }
        try {
            ctx.startActivity(launch);
            call.resolve();
        } catch (RuntimeException e) {
            // Not logged: the error names the app. The web page tells the user.
            call.reject("The app could not be opened", "not_found");
        }
    }

    @PluginMethod
    public void ack(PluginCall call) {
        StudyGuardService.answered();
        call.resolve();
    }

    private void openSettings(Intent intent) {
        getContext().startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    private static String settingsAction(String which) {
        if (which == null) return null;
        switch (which) {
            case "usage":
                return Settings.ACTION_USAGE_ACCESS_SETTINGS;
            case "overlay":
                return Settings.ACTION_MANAGE_OVERLAY_PERMISSION;
            case "appInfo":
                return Settings.ACTION_APPLICATION_DETAILS_SETTINGS;
            default:
                return null;
        }
    }

    /** null unless every item is a non-empty string. */
    private static ArrayList<String> appIds(JSArray list) {
        ArrayList<String> ids = new ArrayList<>();
        for (int i = 0; i < list.length(); i++) {
            Object item = list.opt(i);
            if (!(item instanceof String) || ((String) item).isEmpty()) return null;
            ids.add((String) item);
        }
        return ids;
    }
}
