package io.github.ando144.askestream;

import android.content.Context;
import android.content.Intent;
import android.os.SystemClock;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/**
 * Bridge between the home-screen widgets and the web app: keeps the widget state fresh while the
 * app lives and hands over the order (play, shuffle, library, search) that a widget tap carried.
 */
@CapacitorPlugin(name = "AskeWidget")
public class WidgetPlugin extends Plugin {

    /** Order that opened the app, kept until the web app is ready to ask for it. */
    private String pending;

    /** How long after opening the play button may still send the app back to the home screen. */
    private static final long BACK_TO_HOME_WINDOW_MS = 15_000;

    /** The app was opened by the play button: hide it again once music starts. */
    private boolean backToHomeWhenPlaying;

    /** When the play button opened the app; the "back to home" is only valid shortly after. */
    private long openedAtMs;

    private final AutoHub.Observer observer = this::onHubChanged;

    /** Last song written to disk: playback ticks every few seconds and must not rewrite the cover. */
    private JSONObject savedNowPlaying;

    @Override
    public void load() {
        WidgetStore.appAlive = true;
        pending = consumeCommand(getActivity().getIntent());
        backToHomeWhenPlaying = "play".equals(pending);
        openedAtMs = SystemClock.elapsedRealtime();
        AutoHub.get().addObserver(observer);
        WidgetUpdater.refreshAll(getContext());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String command = consumeCommand(intent);
        if (command == null) return;
        JSObject data = new JSObject();
        data.put("command", command);
        // Retained: the order is not lost if the web app is not listening yet.
        notifyListeners("command", data, true);
    }

    /** Resolves {command: string | null} and forgets it. */
    @PluginMethod
    public void takePending(PluginCall call) {
        JSObject ret = new JSObject();
        // JSONObject.NULL keeps the key: put(key, null) would drop it.
        ret.put("command", pending == null ? JSONObject.NULL : pending);
        pending = null;
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        WidgetStore.appAlive = false;
        AutoHub.get().removeObserver(observer);
        WidgetUpdater.refreshAll(getContext());
        super.handleOnDestroy();
    }

    private void onHubChanged() {
        Context context = getContext();
        AutoHub hub = AutoHub.get();
        JSONObject nowPlaying = hub.getNowPlaying();
        if (nowPlaying != savedNowPlaying) {
            WidgetStore.saveNowPlaying(context, nowPlaying);
            savedNowPlaying = nowPlaying;
        }
        JSONObject playback = hub.getPlayback();
        boolean playing = playback != null && "playing".equals(playback.optString("state"));
        WidgetStore.savePlaying(context, playing);
        WidgetStore.setNeedsOpen(context, false);
        WidgetUpdater.refreshIfChanged(context);
        if (playing && backToHomeWhenPlaying) {
            // If nothing resumed in time, the user is picking a song by hand: stay put.
            boolean inWindow = SystemClock.elapsedRealtime() - openedAtMs <= BACK_TO_HOME_WINDOW_MS;
            backToHomeWhenPlaying = false;
            if (inWindow) getActivity().moveTaskToBack(true);
        }
    }

    /** The known order of the intent (or null), marking the intent as already handled. */
    private String consumeCommand(Intent intent) {
        if (intent == null) return null;
        String command = intent.getStringExtra(WidgetActions.EXTRA_LAUNCH);
        if (command == null) return null;
        // So that recreating the activity does not repeat it.
        intent.removeExtra(WidgetActions.EXTRA_LAUNCH);
        // Reopening from "recent apps" replays the original intent: that is not a new order.
        boolean replayed = (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (replayed || !WidgetActions.LAUNCH_COMMANDS.contains(command)) return null;
        return command;
    }
}
