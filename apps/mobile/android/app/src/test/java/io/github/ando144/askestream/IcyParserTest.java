package io.github.ando144.askestream;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.junit.Test;

public class IcyParserTest {

    /** A metadata block as a station sends it: padded with zeros to a multiple of 16. */
    private static byte[] block(String text, Charset charset) {
        byte[] bytes = text.getBytes(charset);
        return Arrays.copyOf(bytes, (bytes.length + 15) / 16 * 16);
    }

    private static String title(String text) {
        return IcyParser.title(block(text, StandardCharsets.UTF_8));
    }

    @Test
    public void readsTheTitle() {
        assertEquals("Artist - Song", title("StreamTitle='Artist - Song';"));
        assertEquals("Artist - Song", title("StreamTitle=' Artist - Song ';StreamUrl='http://a.example';"));
    }

    @Test
    public void keepsQuotesInsideTheTitle() {
        assertEquals("Guns N' Roses - Don't Cry", title("StreamTitle='Guns N' Roses - Don't Cry';StreamUrl='';"));
        assertEquals("The '; Song", title("StreamTitle='The '; Song';"));
    }

    @Test
    public void stopsBeforeAnyOtherField() {
        String ads = "adw_ad='false';durationMilliseconds='0';";
        assertEquals("Artist - Song", title("StreamTitle='Artist - Song';" + ads));
        assertEquals("Artist - Song", title("StreamTitle='Artist - Song'; StreamUrl='';"));
        assertNull(title("StreamTitle='';adw_ad='true';adId='12';"));
    }

    @Test
    public void readsAccentsInBothEncodings() {
        String text = "StreamTitle='Beñat - Canción';";
        assertEquals("Beñat - Canción", IcyParser.title(block(text, StandardCharsets.UTF_8)));
        assertEquals("Beñat - Canción", IcyParser.title(block(text, StandardCharsets.ISO_8859_1)));
    }

    @Test
    public void ignoresEmptyAndMeaninglessTitles() {
        assertNull(title("StreamTitle='';"));
        assertNull(title("StreamTitle='   ';"));
        assertNull(title("StreamTitle=' - ';"));
        assertNull(title("StreamTitle='http://radio.example/live';"));
        assertNull(title("StreamTitle='www.radio.example';"));
        assertNull(title("StreamTitle='radio.com';"));
    }

    @Test
    public void keepsTitlesThatOnlyLookLikeAddresses() {
        assertEquals("Mr. Big - To Be With You", title("StreamTitle='Mr. Big - To Be With You';"));
    }

    @Test
    public void givesNothingWithoutStreamTitle() {
        assertNull(title("StreamUrl='http://a.example';"));
        assertNull(IcyParser.title(new byte[0]));
    }

    @Test
    public void givesNothingForACutBlock() {
        assertNull(title("StreamTitle='Artist - So"));
    }

    @Test
    public void removesControlCharactersAndCutsLongTitles() {
        assertEquals("Artist Song", title("StreamTitle='Artist\u0007 So\nng';"));
        assertEquals("a".repeat(200), title("StreamTitle='" + "a".repeat(300) + "';"));
    }

    @Test
    public void acceptsOnlySensibleIntervals() {
        assertEquals(16_000, IcyParser.metaInt("16000"));
        assertEquals(1, IcyParser.metaInt(" 1 "));
        assertEquals(1_000_000, IcyParser.metaInt("1000000"));
        for (String bad : new String[] {null, "", "0", "-5", "1000001", "16k", "99999999999"}) {
            assertEquals(0, IcyParser.metaInt(bad));
        }
    }
}
