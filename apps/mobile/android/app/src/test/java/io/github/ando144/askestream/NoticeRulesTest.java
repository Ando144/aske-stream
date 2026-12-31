package io.github.ando144.askestream;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.Test;

public class NoticeRulesTest {

    private static final String[] ARM64 = {"arm64-v8a", "armeabi-v7a"};
    private static final String[] ARM32 = {"armeabi-v7a", "armeabi"};
    private static final Set<String> NONE = Collections.emptySet();

    private static NoticeRules.Asset asset(String name) {
        return new NoticeRules.Asset(name, "https://github.com/x/" + name);
    }

    private static NoticeRules.Release release(String tag, NoticeRules.Asset... assets) {
        return new NoticeRules.Release(tag, false, false, Arrays.asList(assets));
    }

    private static NoticeRules.Release normal(String tag) {
        return release(tag, asset("aske.apk"), asset("aske-armv7.apk"));
    }

    private static Set<String> set(String... values) {
        return new HashSet<>(Arrays.asList(values));
    }

    @Test
    public void comparesVersionsNumerically() {
        assertTrue(NoticeRules.compareVersions("v0.10.0", "0.9.9") > 0);
        assertTrue(NoticeRules.compareVersions("0.9.9", "0.10.0") < 0);
        assertTrue(NoticeRules.compareVersions("1.0.0", "0.99.99") > 0);
        assertEquals(0, NoticeRules.compareVersions("v0.27.0-beta", "0.27.0"));
        assertEquals(0, NoticeRules.compareVersions("1", "1.0.0"));
    }

    @Test
    public void announcesANewerVersion() {
        assertEquals("v:0.28.0", NoticeRules.updateKey(normal("v0.28.0"), "0.27.0", ARM64, NONE));
    }

    @Test
    public void ignoresTheSameOrAnOlderVersion() {
        assertNull(NoticeRules.updateKey(normal("v0.27.0"), "0.27.0", ARM64, NONE));
        assertNull(NoticeRules.updateKey(normal("v0.26.0"), "0.27.0", ARM64, NONE));
    }

    @Test
    public void ignoresDraftsAndPrereleases() {
        List<NoticeRules.Asset> apks = Collections.singletonList(asset("aske.apk"));
        NoticeRules.Release draft = new NoticeRules.Release("v0.28.0", true, false, apks);
        NoticeRules.Release beta = new NoticeRules.Release("v0.28.0", false, true, apks);
        assertNull(NoticeRules.updateKey(draft, "0.27.0", ARM64, NONE));
        assertNull(NoticeRules.updateKey(beta, "0.27.0", ARM64, NONE));
    }

    @Test
    public void needsAnApkForThisProcessor() {
        NoticeRules.Release noApk = release("v0.28.0", asset("notes.txt"));
        NoticeRules.Release insecure =
                release("v0.28.0", new NoticeRules.Asset("aske.apk", "http://x/aske.apk"));
        NoticeRules.Release only64 = release("v0.28.0", asset("aske.apk"));
        NoticeRules.Release only32 = release("v0.28.0", asset("aske-armv7.apk"));
        assertNull(NoticeRules.updateKey(noApk, "0.27.0", ARM64, NONE));
        assertNull(NoticeRules.updateKey(insecure, "0.27.0", ARM64, NONE));
        assertNull(NoticeRules.updateKey(only64, "0.27.0", ARM32, NONE));
        assertEquals("v:0.28.0", NoticeRules.updateKey(only32, "0.27.0", ARM32, NONE));
        // Same fallback as releases.ts: any APK when there is no 64-bit one.
        assertEquals("v:0.28.0", NoticeRules.updateKey(only32, "0.27.0", ARM64, NONE));
    }

    @Test
    public void doesNotRepeatANotifiedOrSeenVersion() {
        assertNull(NoticeRules.updateKey(normal("v0.28.0"), "0.27.0", ARM64, set("v:0.28.0")));
        assertEquals(
                "v:0.29.0",
                NoticeRules.updateKey(normal("v0.29.0"), "0.27.0", ARM64, set("v:0.28.0")));
    }

    @Test
    public void theFirstOfJanuaryGivesOnlyTheYear() {
        NoticeRules.Recap recap =
                NoticeRules.dueRecap(set("2026-12", "2026-05"), LocalDate.of(2027, 1, 1), NONE);
        assertEquals("y:2026", recap.key);
        assertEquals("recap-year", recap.target);
    }

    @Test
    public void theYearLastsAllJanuary() {
        NoticeRules.Recap recap =
                NoticeRules.dueRecap(set("2026-03"), LocalDate.of(2027, 1, 31), NONE);
        assertEquals("y:2026", recap.key);
        assertNull(NoticeRules.dueRecap(set("2026-03"), LocalDate.of(2027, 2, 1), NONE));
    }

    @Test
    public void aSeenYearDoesNotFallBackToDecember() {
        assertNull(
                NoticeRules.dueRecap(set("2026-12"), LocalDate.of(2027, 1, 2), set("y:2026")));
    }

    @Test
    public void theMonthLastsUntilTheTenth() {
        NoticeRules.Recap recap =
                NoticeRules.dueRecap(set("2026-11"), LocalDate.of(2026, 12, 10), NONE);
        assertEquals("m:2026-11", recap.key);
        assertEquals("recap-month", recap.target);
        assertNull(NoticeRules.dueRecap(set("2026-11"), LocalDate.of(2026, 12, 11), NONE));
    }

    @Test
    public void aMonthWithoutMusicHasNoRecap() {
        assertNull(NoticeRules.dueRecap(set("2026-10"), LocalDate.of(2026, 12, 1), NONE));
        assertNull(NoticeRules.dueRecap(NONE, LocalDate.of(2027, 1, 1), NONE));
    }

    @Test
    public void doesNotRepeatARecap() {
        assertNull(
                NoticeRules.dueRecap(set("2026-11"), LocalDate.of(2026, 12, 2), set("m:2026-11")));
    }

    @Test
    public void nightsAreQuiet() {
        assertTrue(NoticeRules.isQuietHour(22));
        assertTrue(NoticeRules.isQuietHour(0));
        assertTrue(NoticeRules.isQuietHour(8));
        assertFalse(NoticeRules.isQuietHour(9));
        assertFalse(NoticeRules.isQuietHour(21));
    }
}
