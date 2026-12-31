package io.github.ando144.askestream;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Asks GitHub for the latest published release. Blocking: never call it on the main thread. */
final class ReleaseCheck {

    /** Same repository as GITHUB_REPO in the web app's config.ts. */
    private static final String LATEST_URL =
            "https://api.github.com/repos/Ando144/aske-stream/releases/latest";

    private static final int TIMEOUT_MS = 10_000;
    private static final int MAX_BYTES = 512 * 1024;

    private ReleaseCheck() {}

    static NoticeRules.Release latest() throws IOException, JSONException {
        HttpURLConnection connection = (HttpURLConnection) new URL(LATEST_URL).openConnection();
        try {
            connection.setConnectTimeout(TIMEOUT_MS);
            connection.setReadTimeout(TIMEOUT_MS);
            connection.setRequestProperty("Accept", "application/vnd.github+json");
            connection.setRequestProperty("User-Agent", "AskeStream");
            int status = connection.getResponseCode();
            if (status != HttpURLConnection.HTTP_OK) throw new IOException("GitHub answered " + status);
            try (InputStream body = connection.getInputStream()) {
                return parse(new JSONObject(read(body)));
            }
        } finally {
            connection.disconnect();
        }
    }

    private static String read(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int count;
        while ((count = in.read(buffer)) != -1) {
            if (out.size() + count > MAX_BYTES) throw new IOException("Release answer too large");
            out.write(buffer, 0, count);
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    private static NoticeRules.Release parse(JSONObject json) {
        List<NoticeRules.Asset> assets = new ArrayList<>();
        JSONArray array = json.optJSONArray("assets");
        for (int i = 0; array != null && i < array.length(); i++) {
            JSONObject asset = array.optJSONObject(i);
            if (asset == null) continue;
            String url = asset.optString("browser_download_url");
            assets.add(new NoticeRules.Asset(asset.optString("name"), url));
        }
        String tag = json.optString("tag_name");
        return new NoticeRules.Release(
                tag.isEmpty() ? null : tag,
                json.optBoolean("draft"),
                json.optBoolean("prerelease"),
                assets);
    }
}
