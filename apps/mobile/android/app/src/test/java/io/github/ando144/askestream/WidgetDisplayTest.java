package io.github.ando144.askestream;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class WidgetDisplayTest {

    @Test
    public void neverPlayedOpensTheLibrary() {
        WidgetDisplay d = WidgetDisplay.of(false, false, true, false);
        assertEquals(PlayTarget.OPEN_APP_LIBRARY, d.playTarget);
        assertFalse(d.showSkip);
        assertFalse(d.showPause);
        assertEquals(WidgetDisplay.SUB_EMPTY, d.subtitle);
    }

    @Test
    public void neverPlayedIgnoresStalePlayingFlag() {
        WidgetDisplay d = WidgetDisplay.of(false, true, false, true);
        assertEquals(PlayTarget.OPEN_APP_LIBRARY, d.playTarget);
        assertFalse(d.showPause);
        assertEquals(WidgetDisplay.SUB_EMPTY, d.subtitle);
    }

    @Test
    public void aliveAndPlayingShowsPauseAndSkips() {
        WidgetDisplay d = WidgetDisplay.of(true, true, true, false);
        assertEquals(PlayTarget.BROADCAST, d.playTarget);
        assertTrue(d.showPause);
        assertTrue(d.showSkip);
        assertEquals(WidgetDisplay.SUB_ARTIST, d.subtitle);
    }

    @Test
    public void aliveAndPausedShowsPlayAndSkips() {
        WidgetDisplay d = WidgetDisplay.of(true, false, true, false);
        assertEquals(PlayTarget.BROADCAST, d.playTarget);
        assertFalse(d.showPause);
        assertTrue(d.showSkip);
    }

    @Test
    public void appClosedResumesByOpeningTheApp() {
        WidgetDisplay d = WidgetDisplay.of(true, true, false, false);
        assertEquals(PlayTarget.OPEN_APP_RESUME, d.playTarget);
        assertFalse(d.showPause);
        assertFalse(d.showSkip);
        assertEquals(WidgetDisplay.SUB_ARTIST, d.subtitle);
    }

    @Test
    public void needsOpenShowsTapToResume() {
        WidgetDisplay d = WidgetDisplay.of(true, false, false, true);
        assertEquals(PlayTarget.OPEN_APP_RESUME, d.playTarget);
        assertEquals(WidgetDisplay.SUB_TAP_TO_RESUME, d.subtitle);
    }

    @Test
    public void needsOpenWinsEvenIfAppIsAlive() {
        WidgetDisplay d = WidgetDisplay.of(true, false, true, true);
        assertEquals(PlayTarget.OPEN_APP_RESUME, d.playTarget);
        assertFalse(d.showSkip);
        assertEquals(WidgetDisplay.SUB_TAP_TO_RESUME, d.subtitle);
    }
}
