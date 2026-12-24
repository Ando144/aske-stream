package io.github.ando144.askestream;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.util.List;
import java.util.function.Consumer;

/**
 * Watches what the phone is playing while another app has cut our music, to tell when it stops.
 * Android sends nothing when an app that took the audio focus for good goes quiet. Needs no
 * permission. Every method must be called on the main thread. Unplugged headphones are the plugin's
 * business: it stops the watcher.
 */
final class InterruptionWatcher {

    private static final long TICK_MS = 1_000L;

    private final AudioManager audio;
    /** Called when watching stops by itself: true if the other app finished, false if given up. */
    private final Consumer<Boolean> onFinished;
    private final Handler handler = new Handler(Looper.getMainLooper());
    /** Null while not watching. */
    private InterruptionRules rules;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            check();
            if (rules != null) handler.postDelayed(this, TICK_MS);
        }
    };

    private final AudioManager.AudioPlaybackCallback playbackCallback = new AudioManager.AudioPlaybackCallback() {
        @Override
        public void onPlaybackConfigChanged(List<AudioPlaybackConfiguration> configs) {
            check();
        }
    };

    InterruptionWatcher(Context context, Consumer<Boolean> onFinished) {
        this.audio = (AudioManager) context.getApplicationContext().getSystemService(Context.AUDIO_SERVICE);
        this.onFinished = onFinished;
    }

    boolean isWatching() {
        return rules != null;
    }

    /** Starting again while watching begins from zero. */
    void start() {
        stop();
        rules = new InterruptionRules(SystemClock.elapsedRealtime());
        audio.registerAudioPlaybackCallback(playbackCallback, handler);
        tick.run();
    }

    /** Safe to call when not watching. */
    void stop() {
        if (rules == null) return;
        rules = null;
        handler.removeCallbacks(tick);
        audio.unregisterAudioPlaybackCallback(playbackCallback);
    }

    private void check() {
        // A callback already queued can arrive after stop().
        if (rules == null) return;
        boolean inCall = audio.getMode() != AudioManager.MODE_NORMAL;
        InterruptionRules.Outcome outcome = rules.check(SystemClock.elapsedRealtime(), isOtherAudioPlaying(), inCall);
        if (outcome == InterruptionRules.Outcome.WAIT) return;
        stop();
        onFinished.accept(outcome == InterruptionRules.Outcome.ENDED);
    }

    /** Music, video, games, assistants and internet calls; not notifications or system sounds. */
    private boolean isOtherAudioPlaying() {
        for (AudioPlaybackConfiguration config : audio.getActivePlaybackConfigurations()) {
            switch (config.getAudioAttributes().getUsage()) {
                case AudioAttributes.USAGE_MEDIA:
                case AudioAttributes.USAGE_GAME:
                case AudioAttributes.USAGE_UNKNOWN:
                case AudioAttributes.USAGE_ASSISTANT:
                case AudioAttributes.USAGE_VOICE_COMMUNICATION:
                    return true;
                default:
                    break;
            }
        }
        return false;
    }
}
