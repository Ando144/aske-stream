package io.github.ando144.askestream;

import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Reads the ICY ("Shoutcast") metadata a radio station mixes into its stream. No Android classes
 * here, so it is covered by plain unit tests.
 */
final class IcyParser {

    private static final int MAX_META_INT = 1_000_000;
    private static final int MAX_TITLE_CHARS = 200;

    /** The title ends at the quote followed by the next field, or by nothing: it may hold quotes. */
    private static final Pattern STREAM_TITLE =
            Pattern.compile("StreamTitle='(.*?)';(?=\\s*(?:$|[A-Za-z_][\\w-]*=))", Pattern.DOTALL);

    /** Stations without song data often send their website instead. */
    private static final Pattern WEB_ADDRESS = Pattern.compile(
            "(?:(?:https?://|www\\.)\\S+|[\\w-]+(?:\\.[\\w-]+)*\\.(?:com|net|org|info|fm|es|eus)(?:/\\S*)?)",
            Pattern.CASE_INSENSITIVE);

    private IcyParser() {}

    /** Audio bytes between two metadata blocks (the icy-metaint header), or 0 if unusable. */
    static int metaInt(String header) {
        if (header == null) return 0;
        try {
            int value = Integer.parseInt(header.trim());
            return value > 0 && value <= MAX_META_INT ? value : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /** What is playing according to one metadata block, or null if it does not say. */
    static String title(byte[] block) {
        Matcher match = STREAM_TITLE.matcher(decode(block));
        if (!match.find()) return null;
        String title = clean(match.group(1));
        boolean meaningless = title.isEmpty() || title.equals("-") || WEB_ADDRESS.matcher(title).matches();
        return meaningless ? null : title;
    }

    /** UTF-8 when valid, ISO-8859-1 otherwise; without the zeros that pad the block. */
    private static String decode(byte[] block) {
        int length = block.length;
        while (length > 0 && block[length - 1] == 0) length--;
        try {
            return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(block, 0, length)).toString();
        } catch (CharacterCodingException e) {
            return new String(block, 0, length, StandardCharsets.ISO_8859_1);
        }
    }

    private static String clean(String raw) {
        StringBuilder out = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (!Character.isISOControl(c)) out.append(c);
        }
        String text = out.toString().trim();
        if (text.length() <= MAX_TITLE_CHARS) return text;
        // Never cut an emoji in half.
        int end = Character.isHighSurrogate(text.charAt(MAX_TITLE_CHARS - 1)) ? MAX_TITLE_CHARS - 1 : MAX_TITLE_CHARS;
        return text.substring(0, end).trim();
    }
}
