"""Similar songs: the spark in the full screen player (suggestions with a spark, YouTube ones
downloaded on time), "Change similar songs" in the queue and the question about learning.

The daily and weekly mixes are off here (v22_mixes.py checks them), so that only similar songs ask
YouTube for related videos.

Needs the fakenative build (see README.md). The fake phone answers `related` with six fixed videos.
SHOTS overrides the screenshot folder. Texts are read from the app's Spanish file by key, so the
test does not depend on the wording.
"""

import os
import re

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Finger, Network, middle
from v9_095 import open_tab, player, set_up_phone_library, stored, wait_downloads, wait_for

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots18")
I18N = os.path.join(HERE, "..", "..", "src", "i18n")
ES_FILE = os.path.join(I18N, "es.ts")
PLAYBACK_FILE = os.path.join(I18N, "playback.ts")
RECOMMEND_FILE = os.path.join(I18N, "recommend.ts")
VIDEO_IDS = [f"song000000{n}" for n in range(1, 9)]
MAX_SUGGESTED = 10
PREFETCH_AHEAD = 3

DELAY_KEY = "aske:test-suggestion-delay-ms"
FAIL_KEY = "aske:test-suggestion-fail"
OWN_VIDEO_ID = "song0000002"  # in the library and offered by the fake phone
OWN_TITLE_ID = "duptitle001"  # same title and artist as a library song, other id
REFILL_ROUNDS = 2

INIT_SCRIPT = """
localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));
if (!localStorage.getItem('aske:prefs'))
  localStorage.setItem('aske:prefs', JSON.stringify({ mixesEnabled: false }));
"""
TASTE_KEY = "aske:taste-consent-v1"
NARROW = {"width": 360, "height": 780}
LONG_TITLE = "Una canción con un título larguísimo que no cabe de ninguna manera en la pantalla"


def spanish_part(path):
    text = open(path, encoding="utf-8").read()
    # playback.ts and recommend.ts hold en, es and eu objects: keep only the Spanish one.
    for name in ("playback", "recommend"):
        if path.endswith(f"{name}.ts"):
            return text.split(f"export const {name}Es")[1].split(f"export const {name}Eu")[0]
    return text


def load_messages():
    files = (ES_FILE, PLAYBACK_FILE, RECOMMEND_FILE)
    text = "\n".join(spanish_part(path) for path in files)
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


def spark(page):
    """The spark next to the heart; its label changes while it searches."""
    labels = (msg("similar.button"), msg("similar.working"))
    selector = ", ".join(f".np-swipe button[aria-label='{label}']" for label in labels)
    return page.locator(selector)


def wait_search_done(page):
    expect(spark(page)).to_have_attribute("aria-label", msg("similar.button"))


def turn_on(page):
    spark(page).click()
    expect(spark(page)).to_have_attribute("aria-pressed", "true")
    wait_search_done(page)


def turn_off(page):
    spark(page).click()
    expect(spark(page)).to_have_attribute("aria-pressed", "false")


def question(page):
    return page.get_by_text(msg("taste.ask.title"))


def check_question(page):
    open_queue(page)
    expect(spark(page)).to_have_attribute("aria-pressed", "false")
    assert stored(page, TASTE_KEY) is None
    spark(page).click()
    expect(question(page)).to_be_visible()
    assert not suggested_ids(page), "similar songs started before the answer"
    shot(page, "00-pregunta")
    page.get_by_role("button", name=msg("taste.ask.yes")).click()
    expect(question(page)).to_have_count(0)
    assert stored(page, TASTE_KEY) == "on", stored(page, TASTE_KEY)
    wait_for(page, lambda: suggested_ids(page), "suggestions after answering")
    wait_search_done(page)
    print("ok question: asked on the first tap, 'yes' is stored and similar songs start")


def check_button_and_tip(page):
    expect(spark(page)).to_have_attribute("aria-pressed", "true")
    page.locator(".queue-panel").scroll_into_view_if_needed()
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


def bookmark(page, key):
    return page.locator(".np-swipe button[aria-label='%s']" % msg(key))


def assert_lit(button):
    expect(button).to_have_attribute("aria-pressed", "true")
    expect(button).to_have_class(re.compile(r"\bon\b"))
    expect(button).to_be_enabled()
    expect(button.locator("svg")).to_have_attribute("fill", "currentColor")


def check_keep_sheet(page, video):
    """The sheet opens at once; "only in the library" closes it and the bookmark stays lit."""
    bookmark(page, "similar.keep").click()
    sheet = page.locator(".keep-sheet")
    expect(sheet).to_be_visible()
    expect(sheet.locator(".sheet-header .track-title")).to_contain_text(video)
    expect(sheet.locator(".sheet-header img, .sheet-header svg").first).to_be_visible()
    expect(sheet.get_by_role("button", name=msg("playlists.new"))).to_be_visible()
    shot(page, "02-guardar")
    sheet.get_by_role("button", name=msg("similar.keepOnlyLibrary")).click()
    expect(sheet).to_have_count(0)


def check_play_and_keep(page):
    current = play_until_suggestion(page)
    wait_playing(page)
    video = current[len("sg-") :]
    check_keep_sheet(page, video)
    wait_for(
        page,
        lambda: sum(1 for c in calls(page) if c == f"download {video}") >= 2,
        "the normal download of the kept song",
    )
    wait_for(page, lambda: video in source_refs(page).values(), "the song in the library")
    saved = bookmark(page, "similar.keepSaved")
    expect(saved).to_be_visible()
    assert_lit(saved)
    assert current_id(page) == current, "saving changed the song"
    shot(page, "02b-guardada")
    print("ok play and keep: the sheet opens, the bookmark stays lit after the normal download")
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


def check_off(page):
    pending = set(pending_suggestions(page))
    assert pending, "needs suggestions to remove"
    own = [i for i in upcoming(page) if i not in set(suggested_ids(page))]
    turn_off(page)
    expect(page.locator(".toast", has_text=msg("similar.turnedOff"))).to_be_visible()
    wait_for(page, lambda: not pending & set(upcoming(page)), "pending suggestions to go")
    assert [i for i in upcoming(page) if not is_suggestion(i)] == own, "own songs changed"
    expect(page.locator(".queue-panel .similar-row .btn")).to_have_count(0)
    shot(page, "07-apagadas")
    print(f"ok off: the {len(pending)} pending suggestions are removed, own songs stay")


# Taps the spark again while the phone is answering the first related search.
TAP_DURING_SEARCH = """(labels) => {
  const calls = window.__fakeNative.calls;
  calls.push = (entry) => {
    const length = Array.prototype.push.call(calls, entry);
    if (entry.startsWith('related ') && !window.__tappedDuringSearch) {
      window.__tappedDuringSearch = true;
      const selector = labels.map((l) => `.np-swipe button[aria-label='${l}']`).join(', ');
      document.querySelector(selector).click();
    }
    return length;
  };
}"""


def check_off_while_searching(page):
    before = upcoming(page)
    page.evaluate(TAP_DURING_SEARCH, [msg("similar.button"), msg("similar.working")])
    spark(page).click()
    wait_for(page, lambda: page.evaluate("() => !!window.__tappedDuringSearch"), "the search")
    expect(question(page)).to_have_count(0)
    page.wait_for_timeout(2000)
    expect(spark(page)).to_have_attribute("aria-pressed", "false")
    assert upcoming(page) == before, "a cancelled search changed the queue"
    assert not pending_suggestions(page)
    page.evaluate("() => delete window.__fakeNative.calls.push")
    turn_on(page)
    wait_for(page, lambda: pending_suggestions(page), "suggestions after turning on again")
    expect(question(page)).to_have_count(0)
    print("ok off while searching: nothing comes back; turning on again does not ask")


def check_spark_touch(page):
    """A drag starting on the spark does not move the cover; a tap does not change song."""
    finger = Finger(page)
    spark(page).scroll_into_view_if_needed()
    before = current_id(page)
    box = spark(page).bounding_box()
    title = page.locator(".np-swipe .np-title").first
    resting = title.bounding_box()["x"]
    finger.down(box["x"] + box["width"] / 2, middle(spark(page)))
    finger.move_to(40)
    expect(page.locator(".np-swipe .swipe-neighbour")).to_have_count(0)
    assert abs(title.bounding_box()["x"] - resting) < 1, "the song was dragged by the spark"
    finger.up()
    page.wait_for_timeout(600)
    assert current_id(page) == before, "dragging from the spark changed the song"
    pressed = spark(page).get_attribute("aria-pressed")
    spark(page).tap()
    expect(spark(page)).to_have_attribute("aria-pressed", "false" if pressed == "true" else "true")
    wait_search_done(page)
    spark(page).tap()
    expect(spark(page)).to_have_attribute("aria-pressed", pressed)
    wait_search_done(page)
    assert current_id(page) == before, "tapping the spark changed the song"
    print("ok spark touch: no drag, no song change")


def assert_whole(page, locator, width):
    box = locator.bounding_box()
    assert box["width"] >= 24 and box["height"] >= 24, box
    assert box["x"] >= 0 and box["x"] + box["width"] <= width, f"cut at {width}px: {box}"


def check_narrow(page):
    """360 px and a very long title: the spark and the heart are whole."""
    page.set_viewport_size(NARROW)
    title = page.locator(".np-swipe .np-title").first
    title.evaluate("(e, text) => { e.firstChild.data = text; }", LONG_TITLE)
    spark(page).scroll_into_view_if_needed()
    heart = page.locator(".np-swipe span.row > button").last
    assert_whole(page, spark(page), NARROW["width"])
    assert_whole(page, heart, NARROW["width"])
    text, mark = title.bounding_box(), spark(page).bounding_box()
    assert text["x"] + text["width"] <= mark["x"] + 1, f"title under the spark: {text} {mark}"
    overflow = page.evaluate("() => document.documentElement.scrollWidth")
    assert overflow <= NARROW["width"], f"the page scrolls sideways: {overflow}"
    shot(page, "08-estrecho")
    page.set_viewport_size(PHONE)
    print("ok narrow: spark and heart whole at 360 px with a long title")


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
    allowed = {refs[i] for i in expected[:4] if i in refs}
    new_calls = calls(page)[calls_before:]
    new_seeds = {c.split(" ", 1)[1] for c in new_calls if c.startswith("related ")}
    assert new_seeds and new_seeds <= allowed, f"seeds {new_seeds} are not the first songs {allowed}"
    print(f"ok shuffle: kept, spaced and re-mixed in shuffled order, seeds {len(new_seeds)} from the first four")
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
    page.locator(".settings-row[href='/settings/music']").click()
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
    check_question(page)
    ids = check_button_and_tip(page)
    check_tip(page)
    check_off(page)
    check_off_while_searching(page)
    check_spark_touch(page)
    check_narrow(page)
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
