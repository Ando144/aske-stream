package io.github.ando144.askestream;

/**
 * Decides whether another app's interruption of the music is over. Pure (no android.*) so it can be
 * unit tested; {@link InterruptionWatcher} feeds it what the phone is playing.
 */
final class InterruptionRules {

    enum Outcome { WAIT, ENDED, CANCELED }

    /** Nothing else heard in this time: it was not another app (headphones unplugged, for example). */
    private static final long FIRST_SOUND_MS = 5_000L;
    /** Silence this long means the other app has finished, not that it is changing video. */
    private static final long QUIET_MS = 2_000L;
    private static final long MAX_INTERRUPTION_MS = 30L * 60 * 1000;

    private final long startedAt;
    private boolean heardOtherAudio = false;
    private boolean quiet = false;
    private long quietSince;

    InterruptionRules(long startedAt) {
        this.startedAt = startedAt;
    }

    /** Times are in milliseconds from any monotonic clock. A call counts as other audio. */
    Outcome check(long now, boolean otherAudio, boolean inCall) {
        if (now - startedAt >= MAX_INTERRUPTION_MS) return Outcome.CANCELED;
        if (otherAudio || inCall) {
            heardOtherAudio = true;
            quiet = false;
            return Outcome.WAIT;
        }
        if (!heardOtherAudio) {
            return now - startedAt >= FIRST_SOUND_MS ? Outcome.CANCELED : Outcome.WAIT;
        }
        if (!quiet) {
            quiet = true;
            quietSince = now;
        }
        return now - quietSince >= QUIET_MS ? Outcome.ENDED : Outcome.WAIT;
    }
}
