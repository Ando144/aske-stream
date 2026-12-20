package io.github.ando144.askestream;

/** Pure decision of what the widget shows and what its play button does (no Android imports). */
final class WidgetDisplay {

    static final int SUB_ARTIST = 0;
    static final int SUB_EMPTY = 1;
    static final int SUB_TAP_TO_RESUME = 2;

    final boolean showPause;
    final boolean showSkip;
    final PlayTarget playTarget;
    final int subtitle;

    private WidgetDisplay(boolean showPause, boolean showSkip, PlayTarget playTarget, int subtitle) {
        this.showPause = showPause;
        this.showSkip = showSkip;
        this.playTarget = playTarget;
        this.subtitle = subtitle;
    }

    static WidgetDisplay of(boolean hasSong, boolean playing, boolean appAlive, boolean needsOpen) {
        if (!hasSong) {
            return new WidgetDisplay(false, false, PlayTarget.OPEN_APP_LIBRARY, SUB_EMPTY);
        }
        if (appAlive && !needsOpen) {
            return new WidgetDisplay(playing, true, PlayTarget.BROADCAST, SUB_ARTIST);
        }
        int subtitle = needsOpen ? SUB_TAP_TO_RESUME : SUB_ARTIST;
        return new WidgetDisplay(false, false, PlayTarget.OPEN_APP_RESUME, subtitle);
    }
}
