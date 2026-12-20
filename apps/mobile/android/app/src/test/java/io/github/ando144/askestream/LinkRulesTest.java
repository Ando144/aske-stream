package io.github.ando144.askestream;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class LinkRulesTest {

    @Test
    public void acceptsSearchesAndKnownLinks() {
        String[] ok = {
            "ytsearch20:lofi beats",
            "ytsearch:-hola",
            "https://www.youtube.com/playlist?list=PL123",
            "https://youtu.be/abcdefghijk",
            "https://music.youtube.com/watch?v=abc",
            "https://soundcloud.com/a/b",
            "https://artist.bandcamp.com/album/x",
        };
        for (String url : ok) assertTrue(url, LinkRules.isListable(url));
    }

    @Test
    public void rejectsEverythingElse() {
        String[] bad = {
            null,
            "",
            "--exec rm",
            "-o /x",
            "http://www.youtube.com/watch?v=x",
            "https://youtube.com.evil.com/x",
            "https://evilyoutube.com/x",
            "https://user@www.youtube.com/x",
            "file:///etc/passwd",
            "ytsearch20",
            "ytsearch20:a\nb",
            "https://example.com/x",
            "https://www.youtube.com/watch?v=" + "a".repeat(300),
        };
        for (String url : bad) assertFalse(String.valueOf(url), LinkRules.isListable(url));
    }

    @Test
    public void audioUrlsAreOnlySoundCloudAndBandcamp() {
        assertTrue(LinkRules.isAllowedAudioUrl("https://soundcloud.com/a/b"));
        assertFalse(LinkRules.isAllowedAudioUrl("https://youtu.be/abcdefghijk"));
        assertFalse(LinkRules.isAllowedAudioUrl("http://soundcloud.com/a/b"));
    }
}
