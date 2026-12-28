package io.github.ando144.askestream;

import java.util.HashSet;
import java.util.Set;

/**
 * Decides what the study guard does with the app that is in front. Pure (no android.*) so it can be
 * unit tested; {@link StudyGuardService} feeds it what the phone is showing. Times are in
 * milliseconds from any monotonic clock.
 */
final class GuardRules {

    enum Action { NONE, RETURN, STOP_ENDED, STOP_PERMISSION, STOP_UNANSWERED }

    /** A forbidden app must stay this long in front. */
    static final long GRACE_MS = 800L;
    /** Minimum time between two returns. */
    static final long RETRY_MS = 4_000L;
    static final int MAX_UNANSWERED = 3;

    private static final long NEVER = -1L;

    private final Set<String> allowed;
    private final Set<String> blocked;
    private final long deadline;
    private long forbiddenSince = NEVER;
    private long returnedAt = NEVER;
    private int unanswered = 0;

    GuardRules(Set<String> allowed, Set<String> blocked, long deadline) {
        this.allowed = new HashSet<>(allowed);
        this.blocked = new HashSet<>(blocked);
        this.deadline = deadline;
    }

    /** foreground may be null (unknown): NONE. blocked wins over allowed. */
    Action check(long now, String foreground, boolean inCall, boolean hasPermission) {
        if (now >= deadline) return Action.STOP_ENDED;
        if (!hasPermission) return Action.STOP_PERMISSION;
        if (inCall || !isForbidden(foreground)) {
            forbiddenSince = NEVER;
            return Action.NONE;
        }
        if (forbiddenSince == NEVER) forbiddenSince = now;
        if (now - forbiddenSince < GRACE_MS) return Action.NONE;
        if (returnedAt != NEVER && now - returnedAt < RETRY_MS) return Action.NONE;
        if (unanswered >= MAX_UNANSWERED) return Action.STOP_UNANSWERED;
        unanswered++;
        returnedAt = now;
        return Action.RETURN;
    }

    /** The web page confirmed it is in front. */
    void answered() {
        unanswered = 0;
    }

    private boolean isForbidden(String app) {
        return app != null && (blocked.contains(app) || !allowed.contains(app));
    }
}
