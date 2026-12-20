package io.github.ando144.askestream;

import java.net.URI;
import java.util.Locale;
import java.util.Arrays;
import java.util.List;

/** Pure allow-list for links handed to yt-dlp (no Android dependencies). */
final class LinkRules {
    private static final int MAX_LENGTH = 300;
    private static final List<String> YOUTUBE_HOSTS = Arrays.asList(
        "youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be");

    private LinkRules() {}

    /** SoundCloud/Bandcamp only: https, exact hosts, no user info, <= 300 chars. */
    static boolean isAllowedAudioUrl(String url) {
        String host = httpsHost(url);
        if (host == null) return false;
        return host.equals("soundcloud.com") || host.equals("www.soundcloud.com")
            || host.equals("m.soundcloud.com") || host.equals("on.soundcloud.com")
            || host.matches("[a-z0-9-]+\\.bandcamp\\.com");
    }

    /** "ytsearch<N>:<query>", YouTube https links, or isAllowedAudioUrl. Never starts with '-'. */
    static boolean isListable(String url) {
        if (url == null || url.isEmpty() || url.length() > MAX_LENGTH || url.startsWith("-")) return false;
        if (url.indexOf('\n') >= 0 || url.indexOf('\r') >= 0) return false;
        if (url.matches("^ytsearch\\d{0,3}:.+")) return true;
        if (isAllowedAudioUrl(url)) return true;
        String host = httpsHost(url);
        return host != null && YOUTUBE_HOSTS.contains(host);
    }

    /** Lower-case host of a short https URL without user info, or null if it does not qualify. */
    private static String httpsHost(String url) {
        if (url == null || url.isEmpty() || url.length() > MAX_LENGTH) return null;
        try {
            URI uri = new URI(url);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getUserInfo() != null) return null;
            return uri.getHost() == null ? null : uri.getHost().toLowerCase(Locale.ROOT);
        } catch (Exception e) {
            return null;
        }
    }
}
