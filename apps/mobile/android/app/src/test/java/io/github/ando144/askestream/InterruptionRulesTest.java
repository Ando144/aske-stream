package io.github.ando144.askestream;

import static io.github.ando144.askestream.InterruptionRules.Outcome.CANCELED;
import static io.github.ando144.askestream.InterruptionRules.Outcome.ENDED;
import static io.github.ando144.askestream.InterruptionRules.Outcome.WAIT;
import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class InterruptionRulesTest {

    private static final long START = 100_000L;
    private static final long HALF_HOUR = 30L * 60 * 1000;

    private final InterruptionRules rules = new InterruptionRules(START);

    private InterruptionRules.Outcome at(long elapsed, boolean otherAudio) {
        return rules.check(START + elapsed, otherAudio, false);
    }

    @Test
    public void shortGapBetweenTwoVideosDoesNotEnd() {
        assertEquals(WAIT, at(0, true));
        assertEquals(WAIT, at(3_000, false));
        assertEquals(WAIT, at(4_000, true));
        // The gap starts counting again from zero.
        assertEquals(WAIT, at(10_000, false));
        assertEquals(WAIT, at(11_999, false));
    }

    @Test
    public void twoSecondsOfSilenceEnds() {
        assertEquals(WAIT, at(0, true));
        assertEquals(WAIT, at(3_000, false));
        assertEquals(ENDED, at(5_000, false));
    }

    @Test
    public void cancelsWhenNothingSoundsInTheFirstFiveSeconds() {
        assertEquals(WAIT, at(0, false));
        assertEquals(WAIT, at(4_999, false));
        assertEquals(CANCELED, at(5_000, false));
    }

    @Test
    public void audioThatStartsLateInTheWindowCounts() {
        assertEquals(WAIT, at(0, false));
        assertEquals(WAIT, at(4_000, true));
        assertEquals(WAIT, at(6_000, false));
        assertEquals(ENDED, at(8_000, false));
    }

    @Test
    public void neverEndsDuringACall() {
        for (long elapsed = 0; elapsed <= 60_000; elapsed += 1_000) {
            assertEquals(WAIT, rules.check(START + elapsed, false, true));
        }
        assertEquals(WAIT, at(61_000, false));
        assertEquals(ENDED, at(63_000, false));
    }

    @Test
    public void givesUpAfterHalfAnHour() {
        assertEquals(WAIT, at(0, true));
        assertEquals(WAIT, at(HALF_HOUR - 1, true));
        assertEquals(CANCELED, at(HALF_HOUR, true));
    }

    @Test
    public void silenceAfterHalfAnHourDoesNotEnd() {
        assertEquals(WAIT, at(0, true));
        assertEquals(WAIT, at(HALF_HOUR - 3_000, false));
        assertEquals(CANCELED, at(HALF_HOUR, false));
    }
}
