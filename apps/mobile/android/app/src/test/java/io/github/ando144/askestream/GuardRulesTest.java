package io.github.ando144.askestream;

import static io.github.ando144.askestream.GuardRules.Action.NONE;
import static io.github.ando144.askestream.GuardRules.Action.RETURN;
import static io.github.ando144.askestream.GuardRules.Action.STOP_ENDED;
import static io.github.ando144.askestream.GuardRules.Action.STOP_PERMISSION;
import static io.github.ando144.askestream.GuardRules.Action.STOP_UNANSWERED;
import static org.junit.Assert.assertEquals;

import java.util.Arrays;
import java.util.HashSet;
import org.junit.Test;

public class GuardRulesTest {

    private static final long START = 100_000L;
    private static final long DEADLINE = START + 25L * 60 * 1000;
    private static final long GRACE = GuardRules.GRACE_MS;
    private static final long RETRY = GuardRules.RETRY_MS;

    private static final String CALCULATOR = "com.example.calculator";
    private static final String SOCIAL = "com.example.social";
    private static final String SETTINGS = "com.android.settings";

    private final GuardRules rules = new GuardRules(
        new HashSet<>(Arrays.asList(CALCULATOR, SETTINGS)),
        new HashSet<>(Arrays.asList(SETTINGS)),
        DEADLINE
    );

    private GuardRules.Action at(long elapsed, String foreground) {
        return rules.check(START + elapsed, foreground, false, true);
    }

    /** With the social app left in front, the return number {@code i} (from 0) is due now. */
    private GuardRules.Action returnNumber(int i) {
        return at(GRACE + i * RETRY, SOCIAL);
    }

    @Test
    public void anAllowedAppStays() {
        assertEquals(NONE, at(0, CALCULATOR));
        assertEquals(NONE, at(60_000, CALCULATOR));
    }

    @Test
    public void aForbiddenAppIsSentBackOnlyAfterTheGraceTime() {
        assertEquals(NONE, at(0, SOCIAL));
        assertEquals(NONE, at(GRACE - 1, SOCIAL));
        assertEquals(RETURN, at(GRACE, SOCIAL));
    }

    @Test
    public void theGraceTimeStartsAgainAfterLeaving() {
        assertEquals(NONE, at(0, SOCIAL));
        assertEquals(NONE, at(500, CALCULATOR));
        assertEquals(NONE, at(1_000, SOCIAL));
        assertEquals(NONE, at(1_000 + GRACE - 1, SOCIAL));
        assertEquals(RETURN, at(1_000 + GRACE, SOCIAL));
    }

    @Test
    public void waitsBetweenTwoReturns() {
        assertEquals(NONE, at(0, SOCIAL));
        assertEquals(RETURN, returnNumber(0));
        assertEquals(NONE, at(GRACE + 1_000, SOCIAL));
        assertEquals(NONE, at(GRACE + RETRY - 1, SOCIAL));
        assertEquals(RETURN, returnNumber(1));
    }

    @Test
    public void settingsIsBlockedEvenIfAllowed() {
        assertEquals(NONE, at(0, SETTINGS));
        assertEquals(RETURN, at(GRACE, SETTINGS));
    }

    @Test
    public void anUnknownAppDoesNothing() {
        assertEquals(NONE, at(0, null));
        assertEquals(NONE, at(10_000, null));
    }

    @Test
    public void nobodyIsSentBackDuringACall() {
        for (long elapsed = 0; elapsed <= 30_000; elapsed += 1_000) {
            assertEquals(NONE, rules.check(START + elapsed, SOCIAL, true, true));
        }
        // After hanging up the grace time starts from zero.
        assertEquals(NONE, at(31_000, SOCIAL));
        assertEquals(RETURN, at(31_000 + GRACE, SOCIAL));
    }

    @Test
    public void stopsWhenAPermissionIsTakenAway() {
        assertEquals(STOP_PERMISSION, rules.check(START, CALCULATOR, false, false));
        assertEquals(STOP_PERMISSION, rules.check(START, SOCIAL, true, false));
    }

    @Test
    public void stopsAtTheDeadlineWithAForbiddenAppInFront() {
        long last = DEADLINE - START;
        assertEquals(NONE, at(last - 1, SOCIAL));
        assertEquals(STOP_ENDED, at(last, SOCIAL));
        assertEquals(STOP_ENDED, rules.check(DEADLINE, SOCIAL, true, false));
    }

    @Test
    public void givesUpAfterThreeUnansweredReturns() {
        assertEquals(NONE, at(0, SOCIAL));
        for (int i = 0; i < GuardRules.MAX_UNANSWERED; i++) {
            assertEquals(RETURN, returnNumber(i));
        }
        assertEquals(STOP_UNANSWERED, returnNumber(GuardRules.MAX_UNANSWERED));
    }

    @Test
    public void anAnswerResetsTheCount() {
        assertEquals(NONE, at(0, SOCIAL));
        for (int i = 0; i < GuardRules.MAX_UNANSWERED * 3; i++) {
            assertEquals(RETURN, returnNumber(i));
            rules.answered();
        }
    }
}
