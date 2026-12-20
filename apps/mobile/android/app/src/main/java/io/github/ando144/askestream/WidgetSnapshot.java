package io.github.ando144.askestream;

/** Immutable view of everything the widgets paint. */
final class WidgetSnapshot {

    final String title;
    final String artist;
    final boolean hasSong;
    final boolean playing;
    final boolean appAlive;
    final boolean needsOpen;
    final boolean hasArt;

    WidgetSnapshot(
            String title,
            String artist,
            boolean hasSong,
            boolean playing,
            boolean appAlive,
            boolean needsOpen,
            boolean hasArt) {
        this.title = title;
        this.artist = artist;
        this.hasSong = hasSong;
        this.playing = playing;
        this.appAlive = appAlive;
        this.needsOpen = needsOpen;
        this.hasArt = hasArt;
    }

    /** Changes only when something visible changes, so the widget is not repainted for nothing. */
    String key() {
        return title + "|" + artist + "|" + playing + "|" + appAlive + "|" + needsOpen + "|" + hasArt;
    }
}
