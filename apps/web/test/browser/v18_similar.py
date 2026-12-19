"""v0.19: "Add similar songs" in the queue (suggestions with a spark, YouTube ones downloaded on time).

Needs the fakenative build (see README.md). The fake phone answers `related` with six fixed videos.
SHOTS overrides the screenshot folder. Texts are read from the app's Spanish file by key, so the
test does not depend on the wording.
"""

import os
import re

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import open_tab, player, set_up_phone_library, wait_downloads, wait_for

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots18")
I18N = os.path.join(HERE, "..", "..", "src", "i18n")
ES_FILE = os.path.join(I18N, "es.ts")
PLAYBACK_FILE = os.path.join(I18N, "playback.ts")
VIDEO_IDS = [f"song000000{n}" for n in range(1, 9)]
MAX_SUGGESTED = 10
PREFETCH_AHEAD = 3

DELAY_KEY = "aske:test-suggestion-delay-ms"
FAIL_KEY = "aske:test-suggestion-fail"
OWN_VIDEO_ID = "song0000002"  # in the library and offered by the fake phone
OWN_TITLE_ID = "duptitle001"  # same title and artist as a library song, other id
REFILL_ROUNDS = 2

INIT_SCRIPT = """localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));"""


def spanish_part(path):
    text = open(path, encoding="utf-8").read()
    if not path.endswith("playback.ts"):
        return text
    # playback.ts holds en, es and eu objects: keep only the Spanish one.
    return text.split("export const playbackEs")[1].split("export const playbackEu")[0]


def load_messages():
    text = spanish_part(ES_FILE) + "\n" + spanish_part(PLAYBACK_FILE)
    pattern = r"^\s*'([\w.]+)':\s*\n?\s*'((?:[^'\\]|\\.)*)',?$"
    return {m.group(1): m.group(2).replace("\\'", "'") for m in re.finditer(pattern, text, re.M)}


MESSAGES = load_messages()


def msg(key):
    return MESSAGES[key]


def shot(page, name):
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=".toasts { display: none !important; }")


def calls(page):
    return page.evaluate("() => window.__fakeNative.calls")


def suggested_ids(page):
    return player(page).get("suggested") or []


def upcoming(page):
    state = player(page)
    return state["queue"] + state["context"][state["index"] + 1 :]


def is_suggestion(track_id):
    return track_id.startswith("sg-")


def current_id(page):
    return player(page)["currentId"]


def assert_spaced(page):
    """No two suggestions side by side, except at the very end of the list."""
    pending = [i in set(suggested_ids(page)) for i in upcoming(page)]
    while pending and pending[-1]:
        pending.pop()
    for a, b in zip(pending, pending[1:]):
        assert not (a and b), f"two suggestions in a row: {pending}"


def sparks(page):
    return page.locator(".queue-panel .queue-spark")


def set_up_library(page):
    page.goto(BASE + "/")
    set_up_phone_library(page)
    open_tab(page, "Descargar")
    for video_id in VIDEO_IDS:
        page.fill(".dl-search input", f"https://www.youtube.com/watch?v={video_id}")
        page.press(".dl-search input", "Enter")
        link_button = page.locator(".dl-link .btn.primary")
        if link_button.count():
            link_button.click()
        wait_downloads(page, VIDEO_IDS[: VIDEO_IDS.index(video_id) + 1])


def play_library(page):
    open_tab(page, "Biblioteca")
    page.locator(".track").first.click()
    page.wait_for_selector(".mini-player .track-title")


def open_queue(page):
    page.locator(".mini-player button[aria-label='%s']" % msg("player.open")).first.click()
    page.locator(".queue-panel").scroll_into_view_if_needed()


def close_player(page):
    page.locator("button[aria-label='%s']" % msg("player.minimize")).click()


def press_similar(page, key):
    button = page.locator(".queue-panel .similar-row .btn", has_text=msg(key))
    button.scroll_into_view_if_needed()
    button.click()
    page.wait_for_function("() => !document.querySelector('.queue-panel .similar-row .spin')")


def next_song(page):
    page.locator(".np-controls button[aria-label='%s']" % msg("player.next")).click()
    page.wait_for_timeout(300)


def check_button_and_tip(page):
    open_queue(page)
    button = page.locator(".queue-panel .similar-row .btn", has_text=msg("similar.button"))
    expect(button).to_be_visible()
    press_similar(page, "similar.button")
    wait_for(page, lambda: len(suggested_ids(page)) > 0, "suggestions in the player")
    ids = suggested_ids(page)
    assert 1 <= len(ids) <= MAX_SUGGESTED, ids
    assert any(is_suggestion(i) for i in ids), f"no YouTube suggestion among {ids}"
    assert_spaced(page)
    expect(sparks(page)).to_have_count(len(ids))
    rows = page.locator(".queue-panel .queue-item")
    for i in range(rows.count()):
        expect(rows.nth(i).locator("img, svg:not(.queue-spark)").first).to_be_visible()
    expect(page.locator(".queue-panel .similar-row .btn", has_text=msg("similar.buttonAgain"))).to_be_visible()
    shot(page, "01-parecidas")
    print(f"ok add: {len(ids)} suggestions with a spark, spaced out, with a picture")
    return ids


def downloaded_suggestions(page):
    return {c.split(" ", 1)[1] for c in calls(page) if c.startswith("download rel")}


def close_suggestions(page):
    """Videos of the suggestions in the prefetch window: the current song and the next ones."""
    window = upcoming(page)[: PREFETCH_AHEAD - 1]
    return {i[len("sg-") :] for i in window if is_suggestion(i)}


def check_prefetch(page):
    page.wait_for_timeout(1500)
    log = calls(page)
    assert any(c.startswith("related ") for c in log), log
    assert downloaded_suggestions(page) <= close_suggestions(page), "a far suggestion was downloaded"
    # Skip until the first suggestion is inside the window: then it must be downloaded.
    for _ in range(PREFETCH_AHEAD):
        if close_suggestions(page):
            break
        next_song(page)
    near = close_suggestions(page)
    assert near, upcoming(page)
    wait_for(page, lambda: near <= downloaded_suggestions(page), "the close suggestion download")
    page.wait_for_timeout(1000)
    far = {i[len("sg-") :] for i in suggested_ids(page)} - near
    assert not (far & downloaded_suggestions(page)) or far & downloaded_suggestions(page) <= close_suggestions(page)
    print(f"ok prefetch: only suggestions in the next {PREFETCH_AHEAD} songs were downloaded")


def check_change(page, before):
    played_or_fixed = [i for i in before if not is_suggestion(i)]
    press_similar(page, "similar.buttonAgain")
    wait_for(page, lambda: suggested_ids(page) != before, "new suggestions")
    after = suggested_ids(page)
    assert len(after) <= MAX_SUGGESTED, after
    assert_spaced(page)
    assert set(after) != set(before), "the suggestions did not change"
    assert set(played_or_fixed) <= set(upcoming(page)), "own songs lost"
    expect(sparks(page)).to_have_count(len(after))
    print(f"ok change: {len(after)} new suggestions, still at most {MAX_SUGGESTED}")


def play_until_suggestion(page):
    for _ in range(14):
        if is_suggestion(current_id(page)):
            return current_id(page)
        next_song(page)
    raise AssertionError("no suggestion came up while skipping")


def wait_playing(page):
    pause = page.locator(".np-controls button[aria-label='%s']" % msg("common.pause"))
    expect(pause).to_be_visible(timeout=10000)


def check_play_and_keep(page):
    current = play_until_suggestion(page)
    wait_playing(page)
    keep = page.locator(".now-playing button[aria-label='%s']" % msg("similar.keep"))
    keep.click()
    video = current[len("sg-") :]
    wait_for(
        page,
        lambda: sum(1 for c in calls(page) if c == f"download {video}") >= 2,
        "the normal download of the kept song",
    )
    shot(page, "02-guardar")
    print("ok play and keep: the suggestion plays and 'Save to my music' queues a normal download")
    return current


def stored_suggestions(page):
    return page.evaluate(
        """async () => {
          const db = await new Promise((ok, fail) => {
            const r = indexedDB.open('aske');
            r.onsuccess = () => ok(r.result);
            r.onerror = () => fail(r.error);
          });
          return await new Promise((ok, fail) => {
            const r = db.transaction('kv').objectStore('kv').get('similar-v1');
            r.onsuccess = () => ok(Object.keys(r.result || {}));
            r.onerror = () => fail(r.error);
          });
        }"""
    )


def check_expiry(page, played):
    assert played in stored_suggestions(page), "the played suggestion should still be stored"
    # Leave the song: the one that is playing is never deleted.
    next_song(page)
    while is_suggestion(current_id(page)):
        next_song(page)
    page.clock.fast_forward("16:00")
    wait_for(page, lambda: played not in stored_suggestions(page), "the suggestion to expire")
    print("ok expiry: 15 minutes after it played, the suggestion is gone from the store")


def check_failure(page):
    page.evaluate("() => localStorage.setItem('aske:test-related-fail', '1')")
    before = upcoming(page)
    press_similar(page, "similar.buttonAgain")
    expect(page.locator(".toast.error", has_text=msg("similar.youtubeFailed"))).to_be_visible()
    assert upcoming(page) == before, "the queue changed after a failed search"
    page.evaluate("() => localStorage.removeItem('aske:test-related-fail')")
    print("ok failure: the notice shows and the queue does not change")


def check_tip(page):
    tip = page.locator(".queue-panel .screen-tip")
    expect(tip).to_be_visible()
    shot(page, "03-consejo")
    tip.get_by_role("button", name=msg("tips.gotIt")).click()
    expect(tip).to_have_count(0)
    print("ok tip: the spark tip shows and can be closed")


def shuffle_button(page):
    return page.locator(".np-controls .icon-btn[aria-pressed]").first


def source_refs(page):
    return page.evaluate(
        """async () => {
          const db = await new Promise((ok, fail) => {
            const r = indexedDB.open('aske');
            r.onsuccess = () => ok(r.result);
            r.onerror = () => fail(r.error);
          });
          const rows = await new Promise((ok, fail) => {
            const r = db.transaction('tracks').objectStore('tracks').getAll();
            r.onsuccess = () => ok(r.result);
            r.onerror = () => fail(r.error);
          });
          return Object.fromEntries(rows.map((t) => [t.id, t.sourceRef]));
        }"""
    )


def pending_suggestions(page):
    marked = set(suggested_ids(page))
    return [i for i in upcoming(page) if i in marked]


def check_shuffle(page):
    # The ones from before were played or skipped; ask for fresh ones.
    press_similar(page, "similar.buttonAgain")
    wait_for(page, lambda: pending_suggestions(page), "fresh suggestions")
    before = pending_suggestions(page)
    assert before, "needs suggestions in the queue"
    for turn in ("on", "off"):
        shuffle_button(page).click()
        page.wait_for_timeout(500)
        now = pending_suggestions(page)
        assert set(now) == set(before), f"suggestions changed turning shuffle {turn}: {before} {now}"
        assert len(now) <= MAX_SUGGESTED
        assert_spaced(page)
        expect(sparks(page)).to_have_count(len(now))
        if turn == "on":
            shot(page, "04-aleatorio")
    shuffle_button(page).click()
    page.wait_for_timeout(500)
    calls_before = len(calls(page))
    seeds_before = len([c for c in calls(page) if c.startswith("related ")])
    press_similar(page, "similar.buttonAgain")
    wait_for(
        page,
        lambda: len([c for c in calls(page) if c.startswith("related ")]) > seeds_before,
        "the related search",
    )
    wait_for(page, lambda: pending_suggestions(page), "suggestions in shuffled order")
    after = pending_suggestions(page)
    assert after and len(after) <= MAX_SUGGESTED, after
    assert_spaced(page)
    state = player(page)
    own = [i for i in state["context"][state["index"] + 1 :] if i not in state["suggested"]]
    expected = [state["currentId"]] + state["queue"] + own
    refs = source_refs(page)
    allowed = {refs[i] for i in expected[:6] if i in refs}
    new_calls = calls(page)[calls_before:]
    new_seeds = {c.split(" ", 1)[1] for c in new_calls if c.startswith("related ")}
    assert new_seeds and new_seeds <= allowed, f"seeds {new_seeds} are not the first songs {allowed}"
    print(f"ok shuffle: kept, spaced and re-mixed in shuffled order, seeds {len(new_seeds)} from the first six")
    shuffle_button(page).click()
    page.wait_for_timeout(300)


def check_new_list(page):
    assert suggested_ids(page), "needs suggestions before changing list"
    close_player(page)
    open_tab(page, "Biblioteca")
    page.locator(".track").nth(1).click()
    expect(page.locator(".toast", has_text=msg("similar.removed"))).to_be_visible()
    wait_for(page, lambda: not suggested_ids(page), "suggestions to be dropped")
    open_queue(page)
    expect(sparks(page)).to_have_count(0)
    shot(page, "05-otra-lista")
    print("ok new list: no sparks in the queue and the notice shows")


def set_flag(page, key, value):
    if value is None:
        page.evaluate("(k) => localStorage.removeItem(k)", key)
    else:
        page.evaluate("([k, v]) => localStorage.setItem(k, v)", [key, value])


def prefix_of(key):
    """The fixed start of a text that has a {title} hole."""
    return msg(key).split("{")[0].strip()


def suffix_of(key):
    """The fixed end of a text that has a {title} hole."""
    return msg(key).split("}")[-1].strip()


def video_of(track_id):
    return track_id[len("sg-") :]


def check_only_new(page):
    library = set(source_refs(page).values())
    ids = suggested_ids(page)
    assert ids, "needs suggestions"
    assert all(is_suggestion(i) for i in ids), f"an own song was suggested: {ids}"
    videos = {video_of(i) for i in ids}
    assert not videos & library, f"suggested songs already in the library: {videos & library}"
    assert OWN_TITLE_ID not in videos, "a song with the same title and artist was suggested"
    print(f"ok only new: none of the {len(ids)} suggestions is already in the library")


def far_pending(page):
    return pending_suggestions(page)[-1]


def tap_queue_suggestion(page, track_id):
    assert track_id == far_pending(page), "only the last suggestion row is tapped"
    page.locator(".queue-panel .queue-item:has(.queue-spark)").last.locator("button.row").click()


def check_wait_not_skip(page):
    set_flag(page, DELAY_KEY, "4000")
    press_similar(page, "similar.buttonAgain")
    wait_for(page, lambda: pending_suggestions(page), "fresh suggestions")
    target = far_pending(page)
    assert video_of(target) not in downloaded_suggestions(page), "the far suggestion was downloaded"
    tap_queue_suggestion(page, target)
    expect(page.locator(".now-playing .preparing-line", has_text=msg("similar.preparing"))).to_be_visible()
    skipped = page.locator(".toast", has_text=suffix_of("playback.skippedUnavailable"))
    for _ in range(6):
        assert current_id(page) == target, f"moved to {current_id(page)} while preparing"
        assert skipped.count() == 0, "the song was skipped as unavailable while it downloaded"
        page.wait_for_timeout(500)
    shot(page, "06-preparando")
    wait_playing(page)
    assert current_id(page) == target, "the song changed before it played"
    set_flag(page, DELAY_KEY, None)
    print("ok wait: a far suggestion shows 'preparing', is not skipped, and then plays")


def check_failed_prepare(page):
    set_flag(page, FAIL_KEY, "1")
    press_similar(page, "similar.buttonAgain")
    wait_for(page, lambda: pending_suggestions(page), "fresh suggestions")
    target = far_pending(page)
    assert video_of(target) not in downloaded_suggestions(page)
    tap_queue_suggestion(page, target)
    expect(page.locator(".toast.error", has_text=prefix_of("similar.couldNotPrepare"))).to_be_visible(
        timeout=15000  # the phone's queue may still hold slow downloads from the check before
    )
    wait_for(page, lambda: current_id(page) != target, "the next song after the failure")
    set_flag(page, FAIL_KEY, None)
    print("ok failed prepare: the notice shows and the next song plays")


def refill_round(page, seen, library):
    """Skips until few suggestions are left, then waits for new ones."""
    for _ in range(14):
        if len(pending_suggestions(page)) <= 2:
            break
        next_song(page)
    wait_for(page, lambda: set(pending_suggestions(page)) - seen, "new suggestions after skipping")
    fresh = set(pending_suggestions(page)) - seen
    videos = {video_of(i) for i in fresh}
    assert not videos & library, f"refill brought library songs: {videos & library}"
    assert OWN_TITLE_ID not in videos
    assert len(pending_suggestions(page)) == len(set(pending_suggestions(page))), "duplicates"
    assert_spaced(page)
    seen |= fresh
    return len(fresh)


def check_refill(page):
    library = set(source_refs(page).values())
    seen = set(suggested_ids(page))
    press_similar(page, "similar.buttonAgain")
    seen |= set(suggested_ids(page))
    for round_number in range(1, REFILL_ROUNDS + 1):
        added = refill_round(page, seen, library)
        print(f"  refill round {round_number}: {added} new suggestions")
    print("ok refill: skipping to the last suggestions brings new ones, twice, never repeated")


def open_settings(page):
    close_player(page)
    page.locator(".icon-btn[aria-label='Ajustes']").first.click()
    page.locator("#similar-include-own").scroll_into_view_if_needed()


def set_include_own(page, on):
    open_settings(page)
    switch = page.locator("#similar-include-own")
    page.locator("label[for='similar-include-own']").click()
    expect(switch).to_be_checked(checked=on)
    open_tab(page, "Biblioteca")


def check_include_own(page):
    set_include_own(page, True)
    open_queue(page)
    press_similar(page, "similar.buttonAgain")
    assert page.locator(".toast.error").count() == 0, "an error showed with own songs included"
    set_include_own(page, False)
    open_queue(page)
    print("ok include own: the switch turns on, 'Change' works, and it turns off")


def run(browser):
    net = Network()
    context = browser.new_context(
        viewport=PHONE,
        device_scale_factor=2,
        has_touch=True,
        is_mobile=True,
        locale="es-ES",
        service_workers="block",
    )
    context.add_init_script(INIT_SCRIPT)
    context.route("**/*", net.handle)
    page = context.new_page()
    page.clock.install()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    set_up_library(page)
    play_library(page)
    ids = check_button_and_tip(page)
    check_tip(page)
    check_prefetch(page)
    check_change(page, ids)
    played = check_play_and_keep(page)
    check_expiry(page, played)
    check_failure(page)
    check_shuffle(page)
    check_only_new(page)
    check_wait_not_skip(page)
    check_failed_prepare(page)
    check_refill(page)
    check_include_own(page)
    check_new_list(page)
    context.close()
    assert not errors, errors


def main():
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--autoplay-policy=no-user-gesture-required"],
        )
        try:
            run(browser)
        finally:
            browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
