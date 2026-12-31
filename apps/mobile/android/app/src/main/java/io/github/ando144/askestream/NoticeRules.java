package io.github.ando144.askestream;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * When a notification is due. No android.* here, so it runs in plain unit tests. The rules mirror
 * the web app: releases.ts for new versions and stats/ready.ts for the Recap.
 */
final class NoticeRules {

    /** No sound from this hour until {@link #QUIET_UNTIL_HOUR}. */
    private static final int QUIET_FROM_HOUR = 22;

    private static final int QUIET_UNTIL_HOUR = 9;
    private static final int LAST_DAY_OF_MONTH_RECAP = 10;
    private static final Pattern LEADING_NUMBER = Pattern.compile("^\\d{1,9}");
    private static final Pattern ARMV7 = Pattern.compile("armv7|armeabi", Pattern.CASE_INSENSITIVE);

    private NoticeRules() {}

    static final class Asset {
        final String name;
        final String url;

        Asset(String name, String url) {
            this.name = name;
            this.url = url;
        }
    }

    static final class Release {
        final String tag;
        final boolean draft;
        final boolean prerelease;
        final List<Asset> assets;

        Release(String tag, boolean draft, boolean prerelease, List<Asset> assets) {
            this.tag = tag;
            this.draft = draft;
            this.prerelease = prerelease;
            this.assets = assets;
        }
    }

    static final class Recap {
        /** "m:2026-12" or "y:2026". */
        final String key;

        /** "recap-month" or "recap-year". */
        final String target;

        Recap(String key, String target) {
            this.key = key;
            this.target = target;
        }
    }

    /** More than 0 when a is newer than b. */
    static int compareVersions(String a, String b) {
        int[] first = parseVersion(a);
        int[] second = parseVersion(b);
        for (int i = 0; i < 3; i++) {
            if (first[i] != second[i]) return Integer.compare(first[i], second[i]);
        }
        return 0;
    }

    /** "v0.10.2" gives {0, 10, 2}; anything after a "-" is ignored. */
    private static int[] parseVersion(String version) {
        String core = withoutPrefix(version.trim()).split("-", 2)[0];
        String[] parts = core.split("\\.");
        int[] numbers = new int[3];
        for (int i = 0; i < Math.min(parts.length, 3); i++) {
            Matcher digits = LEADING_NUMBER.matcher(parts[i].trim());
            if (digits.find()) numbers[i] = Integer.parseInt(digits.group());
        }
        return numbers;
    }

    private static String withoutPrefix(String tag) {
        return tag.startsWith("v") || tag.startsWith("V") ? tag.substring(1) : tag;
    }

    /** The key ("v:0.28.0") of a release worth announcing, or null. */
    static String updateKey(Release release, String installed, String[] abis, Set<String> handled) {
        if (release.tag == null || release.draft || release.prerelease) return null;
        if (compareVersions(release.tag, installed) <= 0) return null;
        if (!hasApk(release.assets, abis)) return null;
        String key = "v:" + withoutPrefix(release.tag);
        return handled.contains(key) ? null : key;
    }

    private static boolean hasApk(List<Asset> assets, String[] abis) {
        List<Asset> apks = new ArrayList<>();
        for (Asset asset : assets) {
            boolean apk =
                    asset.name != null && asset.name.toLowerCase(Locale.ROOT).endsWith(".apk");
            if (apk && asset.url != null && asset.url.startsWith("https://")) apks.add(asset);
        }
        if (!only32Bit(abis)) return !apks.isEmpty();
        for (Asset asset : apks) {
            if (ARMV7.matcher(asset.name).find()) return true;
        }
        return false;
    }

    private static boolean only32Bit(String[] abis) {
        boolean has32 = false;
        for (String abi : abis) {
            if ("arm64-v8a".equals(abi)) return false;
            if ("armeabi-v7a".equals(abi)) has32 = true;
        }
        return has32;
    }

    /**
     * The Recap to announce today, or null. The year lasts all January and wins over the month, which
     * lasts until the 10th. `playMonths` holds months with music, like "2026-12".
     */
    static Recap dueRecap(Set<String> playMonths, LocalDate today, Set<String> handled) {
        Recap recap = readyRecap(playMonths, today);
        return recap == null || handled.contains(recap.key) ? null : recap;
    }

    private static Recap readyRecap(Set<String> playMonths, LocalDate today) {
        if (today.getMonthValue() == 1) {
            String year = String.valueOf(today.getYear() - 1);
            for (String month : playMonths) {
                if (month.startsWith(year + "-")) return new Recap("y:" + year, "recap-year");
            }
        }
        if (today.getDayOfMonth() > LAST_DAY_OF_MONTH_RECAP) return null;
        // "YearMonth.toString" gives the same "2026-12" shape as the web app.
        String previous = YearMonth.from(today).minusMonths(1).toString();
        return playMonths.contains(previous) ? new Recap("m:" + previous, "recap-month") : null;
    }

    static boolean isQuietHour(int hour) {
        return hour >= QUIET_FROM_HOUR || hour < QUIET_UNTIL_HOUR;
    }
}
