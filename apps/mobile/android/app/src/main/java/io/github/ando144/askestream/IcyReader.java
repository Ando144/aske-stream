package io.github.ando144.askestream;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * One short connection to a radio station to learn what it is playing: reads up to the first ICY
 * metadata block and hangs up. Blocking: never call it on the main thread.
 */
final class IcyReader {

    /** `supported` is false when the station sends no metadata at all. */
    static final class Result {
        final boolean supported;
        final String title;

        private Result(boolean supported, String title) {
            this.supported = supported;
            this.title = title;
        }
    }

    private static final int MAX_REDIRECTS = 5;
    private static final int TIMEOUT_MS = 8_000;
    /** A station that trickles bytes never hits the read timeout: give up anyway. */
    private static final long DEADLINE_NANOS = 30L * 1_000_000_000L;
    private static final int MAX_BYTES = 1024 * 1024;

    private IcyReader() {}

    static boolean isWebAddress(String url) {
        if (url == null) return false;
        return url.regionMatches(true, 0, "http://", 0, 7) || url.regionMatches(true, 0, "https://", 0, 8);
    }

    static Result read(String url) throws IOException {
        String current = url;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            if (!isWebAddress(current)) throw new IOException("Not a web address");
            HttpURLConnection connection = (HttpURLConnection) new URL(current).openConnection();
            try {
                int status = request(connection);
                if (status >= 300 && status < 400) {
                    String next = connection.getHeaderField("Location");
                    if (next == null) throw new IOException("Redirect without an address");
                    current = new URL(new URL(current), next).toString();
                    continue;
                }
                if (status != HttpURLConnection.HTTP_OK) throw new IOException("The station answered " + status);
                return readFirstBlock(connection);
            } finally {
                connection.disconnect();
            }
        }
        throw new IOException("Too many redirects");
    }

    private static int request(HttpURLConnection connection) throws IOException {
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(TIMEOUT_MS);
        connection.setReadTimeout(TIMEOUT_MS);
        connection.setRequestProperty("Icy-MetaData", "1");
        connection.setRequestProperty("User-Agent", "AskeStream-Android");
        connection.setRequestProperty("Connection", "close");
        return connection.getResponseCode();
    }

    private static Result readFirstBlock(HttpURLConnection connection) throws IOException {
        int audioBytes = IcyParser.metaInt(connection.getHeaderField("icy-metaint"));
        if (audioBytes == 0) return new Result(false, null);
        long deadline = System.nanoTime() + DEADLINE_NANOS;
        try (InputStream in = connection.getInputStream()) {
            byte[] buffer = new byte[8192];
            for (int left = audioBytes; left > 0; ) {
                left -= readSome(in, buffer, 0, Math.min(left, buffer.length), deadline);
            }
            // One length byte, counted in groups of 16.
            readSome(in, buffer, 0, 1, deadline);
            int size = (buffer[0] & 0xff) * 16;
            if (audioBytes + 1 + size > MAX_BYTES) throw new IOException("Too much data before the title");
            byte[] block = new byte[size];
            for (int filled = 0; filled < size; ) {
                filled += readSome(in, block, filled, size - filled, deadline);
            }
            return new Result(true, IcyParser.title(block));
        }
    }

    private static int readSome(InputStream in, byte[] into, int offset, int length, long deadline)
            throws IOException {
        if (System.nanoTime() - deadline > 0) throw new IOException("The station is too slow");
        int count = in.read(into, offset, length);
        if (count < 0) throw new IOException("The station hung up");
        return count;
    }
}
