"""The daily and weekly mixes (Android): a mix shows only once all its audio is on the phone,
tomorrow's one is prepared today, mobile data and the switch that allows it, a song that always
fails, the mixes saved by the 0.23, Monday, saving as a playlist and turning them off.

Needs the fakenative build (see README.md). Playwright's clock sets the day, `aske:test-net` sets
what the phone says about the network and `aske:test-fail-video` makes one suggestion fail every
time. SHOTS overrides the screenshot folder.
"""

import os
import re
from datetime import datetime, timedelta, timezone

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import jobs, open_tab, player, set_up_phone_library, stored, wait_downloads, wait_for
from v18_similar import DELAY_KEY, VIDEO_IDS, calls, current_id, downloaded_suggestions, msg, video_of

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots22")
NARROW = {"width": 360, "height": 780}
NET_KEY = "aske:test-net"
MADRID = timezone(timedelta(hours=1))
WEDNESDAY = datetime(2026, 12, 23, 10, 0, tzinfo=MADRID)
THURSDAY, FRIDAY, SATURDAY, SUNDAY, NEXT_MONDAY = (WEDNESDAY + timedelta(days=n) for n in range(1, 6))
FAIL_VIDEO_KEY = "aske:test-fail-video"
# The app asks for up to 15, but takes at most 2 per artist and the fake phone only knows 3 artists.
DAILY_NEW = 6
WEEKLY_NEW = 6
SONG_MS = "2000"  # how long each new song takes while the first mixes are prepared

# Mixes stay off while the library is filled, so that the first ones are built from all 8 songs.
INIT_SCRIPT = """
localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));
if (!localStorage.getItem('aske:prefs'))
  localStorage.setItem('aske:prefs', JSON.stringify({ mixesEnabled: false }));
const connection = new EventTarget();
Object.defineProperty(connection, 'type', {
  get: () => localStorage.getItem('aske:test-net') || 'wifi',
});
Object.defineProperty(navigator, 'connection', { configurable: true, get: () => connection });
// The fake phone asks for this flag when a download ends: the last `download` call is that one.
const getItem = Storage.prototype.getItem;
Storage.prototype.getItem = function (key) {
  if (key === 'aske:test-suggestion-fail') {
    const video = getItem.call(this, 'aske:test-fail-video');
    const last = window.__fakeNative?.calls.filter((c) => c.startsWith('download ')).pop();
    if (video && last === `download ${video}`) return '1';
  }
  return getItem.call(this, key);
};
"""


def shot(page, name):
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=".toasts { display: none !important; }")


def idb(page, store, key=None):
    """One value of an IndexedDB store, or all its rows without a key."""
    return page.evaluate(
        """async ([store, key]) => {
          const done = (r) => new Promise((ok, fail) => {
            r.onsuccess = () => ok(r.result);
            r.onerror = () => fail(r.error);
          });
          const db = await done(indexedDB.open('aske'));
          const from = db.transaction(store).objectStore(store);
          const value = await done(key === null ? from.getAll() : from.get(key));
          db.close();
          return value ?? null;
        }""",
        [store, key],
    )


def saved_mixes(page):
    return idb(page, "kv", "mixes-v2") or {}


def mixes(page):
    """The visible mixes."""
    return saved_mixes(page).get("mixes") or {}


def upcoming_mixes(page):
    """The ones being prepared."""
    return saved_mixes(page).get("next") or {}


def suggestions(page):
    return idb(page, "kv", "similar-v1") or {}


def has_audio(page, ids):
    """Whether every one of these songs, own or new, is on the phone."""
    songs = {t["id"]: t for t in idb(page, "tracks")}
    songs.update(suggestions(page))
    return all(songs.get(i, {}).get("locations", {}).get("device") for i in ids)


def ready(page, slot, kind, key):
    """The mix of this slot and day, if it is complete."""
    mix = (saved_mixes(page).get(slot) or {}).get(kind)
    return mix if mix and mix["key"] == key and has_audio(page, mix["ids"]) else None


def wait_ready(page, slot, kind, key, timeout_ms=40000):
    wait_for(page, lambda: ready(page, slot, kind, key), f"{slot} {kind} {key}", timeout_ms)
    return ready(page, slot, kind, key)


def card(page, kind):
    return page.locator(".mix-cards .card-row", has_text=msg(f"mixes.{kind}"))


def rows(page):
    return page.locator(".track-list .track")


def open_mix(page, kind):
    open_tab(page, "Playlists")
    card(page, kind).click()
    expect(page.locator("h1", has_text=msg(f"mixes.{kind}"))).to_be_visible()


def play_from_library(page):
    """Leaves the mix list, so that its songs are no longer in use."""
    open_tab(page, "Biblioteca")
    page.locator(".track").first.locator(".track-main").click()
    wait_for(page, lambda: not current_id(page).startswith("sg-"), "a library song")


def set_up_library(page):
    page.goto(BASE + "/")
    set_up_phone_library(page)
    open_tab(page, "Descargar")
    for index, video_id in enumerate(VIDEO_IDS):
        page.fill(".dl-search input", f"https://www.youtube.com/watch?v={video_id}")
        page.press(".dl-search input", "Enter")
        link_button = page.locator(".dl-link .btn.primary")
        if link_button.count():
            link_button.click()
        wait_downloads(page, VIDEO_IDS[: index + 1])
    open_tab(page, "Playlists")
    expect(page.locator(".mix-cards")).to_have_count(0)
    page.evaluate("([k, v]) => localStorage.setItem(k, v)", [DELAY_KEY, SONG_MS])
    page.evaluate("() => localStorage.setItem('aske:prefs', JSON.stringify({ mixesEnabled: true }))")
    page.reload()
    page.wait_for_selector(".tabbar")


def assert_inside(page, selector, width):
    """Nothing matched by the selector sticks out of the screen."""
    boxes = page.locator(selector).evaluate_all(
        """(all) => all.map((e) => {
          const r = e.getBoundingClientRect();
          return [e.className.toString(), r.left, r.right, r.width];
        })"""
    )
    assert boxes, f"nothing matches {selector}"
    out = [b for b in boxes if b[3] and (b[1] < -0.5 or b[2] > width + 0.5)]
    assert not out, f"outside {width}px: {out}"
    overflow = page.evaluate("() => document.documentElement.scrollWidth")
    assert overflow <= width, f"the page scrolls sideways: {overflow}"


def check_cards(page):
    open_tab(page, "Playlists")
    for kind, hint in (("daily", "mixes.dailyHint"), ("weekly", "mixes.weeklyHint")):
        expect(card(page, kind)).to_contain_text(msg(hint))
        expect(card(page, kind).locator(".gen-art")).to_be_visible()
        expect(card(page, kind)).to_have_attribute("href", f"/mix/{kind}")
    shot(page, "01-tarjetas")
    page.set_viewport_size(NARROW)
    assert_inside(page, ".mix-cards, .mix-cards *", NARROW["width"])
    shot(page, "02-tarjetas-360")
    page.set_viewport_size(PHONE)
    print("ok cards: both mixes, with picture and hint, inside 360 px")


def check_view(page):
    daily, weekly = mixes(page)["daily"], mixes(page)["weekly"]
    assert len(daily["ids"]) == len(VIDEO_IDS) + DAILY_NEW, daily
    assert len(daily["newIds"]) == DAILY_NEW, daily
    assert len(weekly["ids"]) == WEEKLY_NEW == len(weekly["newIds"]), weekly
    open_mix(page, "daily")
    expect(rows(page)).to_have_count(len(daily["ids"]))
    expect(page.locator(".track-list .queue-spark")).to_have_count(DAILY_NEW)
    expect(page.get_by_text(msg("mixes.note"))).to_be_visible()
    suffix = f"({msg('similar.sparkLabel')})"
    for index in range(rows(page).count()):
        row = rows(page).nth(index)
        expect(row.locator(".track-main img, .track-main .gen-art")).to_have_count(1)
        label = row.locator(".track-main").get_attribute("aria-label")
        assert label.startswith(msg("common.play") + " "), label
        assert label.endswith(suffix) == (daily["ids"][index] in daily["newIds"]), label
    shot(page, "03-mix-de-hoy")
    page.set_viewport_size(NARROW)
    assert_inside(page, ".page, .page *", NARROW["width"])
    shot(page, "04-mix-de-hoy-360")
    page.set_viewport_size(PHONE)
    print(f"ok view: {len(daily['ids'])} rows with picture, {DAILY_NEW} with a spark, inside 360 px")


def downloading_text():
    """The "n of total" text, with the two numbers as groups."""
    pattern = re.escape(msg("mixes.downloading"))
    for name in ("done", "total"):
        pattern = pattern.replace(re.escape("{%s}" % name), r"(\d+)")
    return re.compile(pattern)


def check_first_time(page):
    text = downloading_text()
    open_tab(page, "Playlists")
    daily = card(page, "daily")
    expect(daily).to_contain_text(text, timeout=20000)
    expect(page.locator(".mix-cards a")).to_have_count(0)
    done, total = map(int, text.search(daily.inner_text()).groups())
    assert total == len(VIDEO_IDS) + DAILY_NEW and len(VIDEO_IDS) <= done < total, (done, total)
    assert mixes(page) == {}, "an incomplete mix is visible"
    shot(page, "00-descargando")
    page.evaluate("() => history.pushState(null, '', '/mix/daily')")
    expect(page.locator(".page .empty")).to_contain_text(text)
    expect(rows(page)).to_have_count(0)
    expect(page.locator(".play-fab")).to_have_count(0)
    wait_for(page, lambda: int(text.search(page.locator(".page .empty").inner_text()).group(1)) > done, "progress")
    open_tab(page, "Playlists")
    print(f"ok first time: no link until complete, the card counts {done} of {total} and goes up")


def check_preload(page):
    daily = wait_ready(page, "mixes", "daily", "2026-12-23", 60000)
    weekly = wait_ready(page, "mixes", "weekly", mix_week(page), 60000)
    tomorrow = wait_ready(page, "next", "daily", "2026-12-24", 60000)
    assert ready(page, "mixes", "daily", "2026-12-23"), "today's mix changed"
    order = [c.split(" ", 1)[1] for c in calls(page) if c.startswith("download rel")]
    expected = [video_of(i) for mix in (daily, weekly, tomorrow) for i in mix["newIds"]]
    assert order == expected, f"today, this week, tomorrow: {order} != {expected}"
    page.evaluate("(k) => localStorage.removeItem(k)", DELAY_KEY)
    print("ok preload: today's mix first, then the weekly one, and tomorrow's is ready today")


def mix_week(page):
    return (mixes(page).get("weekly") or upcoming_mixes(page).get("weekly") or {}).get("key")


def check_play_new(page, kind, song_id):
    open_mix(page, kind)
    index = mixes(page)[kind]["ids"].index(song_id)
    rows(page).nth(index).locator(".track-main").click()
    wait_for(page, lambda: current_id(page) == song_id, "the new song")
    pause = page.locator(".mini-player button[aria-label='%s']" % msg("common.pause"))
    expect(pause).to_be_visible(timeout=15000)
    assert current_id(page) == song_id, "the song changed before it played"


def check_play(page):
    song_id = mixes(page)["daily"]["newIds"][0]
    check_play_new(page, "daily", song_id)
    assert player(page)["context"] == mixes(page)["daily"]["ids"], "the list is not the mix"
    shot(page, "05-sonando")
    print("ok play: a new song plays from the view, with the whole mix as the list")


def check_save(page):
    weekly = mixes(page)["weekly"]
    videos = [video_of(i) for i in weekly["newIds"]]
    open_mix(page, "weekly")
    page.get_by_role("button", name=msg("mixes.save")).click()
    expect(page.locator(".toast", has_text=msg("mixes.saved"))).to_be_visible()
    wait_downloads(page, videos)
    queued = [j for j in jobs(page) if j["videoId"] in videos]
    playlist_ids = {j.get("playlistId") for j in queued}
    assert len(queued) == WEEKLY_NEW and len(playlist_ids) == 1 and None not in playlist_ids, queued
    open_tab(page, "Playlists")
    saved = page.locator(".card-row a[href^='/playlist/']", has_text=msg("mixes.weekly"))
    expect(saved).to_have_count(1)
    saved.click()
    expect(page.locator(".track")).to_have_count(WEEKLY_NEW, timeout=15000)
    shot(page, "06-playlist-guardada")
    print(f"ok save: a playlist with the {WEEKLY_NEW} songs of the week")


def set_day(page, moment):
    """Jumps to another day and comes back to the app."""
    page.clock.set_system_time(moment)
    page.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))")


def visit(page, moment):
    """Another day, and the Playlists tab."""
    open_tab(page, "Playlists")
    set_day(page, moment)


def set_net(page, kind):
    if kind is None:
        page.evaluate("(k) => localStorage.removeItem(k)", NET_KEY)
    else:
        page.evaluate("([k, v]) => localStorage.setItem(k, v)", [NET_KEY, kind])


def check_new_day_offline(page):
    tomorrow = upcoming_mixes(page)["daily"]
    play_from_library(page)
    page.context.set_offline(True)
    downloads = downloaded_suggestions(page)
    visit(page, THURSDAY)
    today = wait_ready(page, "mixes", "daily", "2026-12-24", 10000)
    assert today["ids"] == tomorrow["ids"], "not the mix that was prepared"
    assert "daily" not in upcoming_mixes(page), "a mix was made without internet"
    expect(card(page, "daily")).to_contain_text(msg("mixes.dailyHint"))
    check_play_new(page, "daily", today["newIds"][0])
    assert downloaded_suggestions(page) == downloads, "something was downloaded without internet"
    print("ok new day offline: the mix prepared yesterday shows at once and plays")
    play_from_library(page)
    set_net(page, "cellular")
    page.context.set_offline(False)
    wait_for(page, lambda: upcoming_mixes(page).get("daily", {}).get("key") == "2026-12-25", "Friday's mix")


def toggle_mobile_data(page, on):
    open_tab(page, "Biblioteca")
    page.locator(".icon-btn[aria-label='Ajustes']").first.click()
    page.locator(".settings-row[href='/settings/music']").click()
    switch = page.locator("#mixes-mobile-data")
    switch.scroll_into_view_if_needed()
    page.locator("label[for='mixes-mobile-data']").click()
    expect(switch).to_be_checked(checked=on)
    shot(page, f"09-datos-{'si' if on else 'no'}")
    open_tab(page, "Playlists")


def check_mobile_data(page):
    before = mixes(page)["daily"]
    visit(page, FRIDAY)
    wait_for(page, lambda: "weekly" in upcoming_mixes(page), "next week's mix")
    page.wait_for_timeout(3000)
    waiting = upcoming_mixes(page)
    fresh = {video_of(i) for mix in waiting.values() for i in mix["newIds"]}
    assert not fresh & downloaded_suggestions(page), "downloaded on mobile data"
    assert mixes(page)["daily"] == before, "the previous mix did not stay"
    expect(card(page, "daily")).to_contain_text(msg("mixes.previousHint"))
    expect(card(page, "daily")).to_have_attribute("href", "/mix/daily")
    shot(page, "10-el-anterior")
    open_mix(page, "daily")
    expect(page.get_by_text(msg("mixes.previousHint"))).to_be_visible()
    expect(rows(page)).to_have_count(len(before["ids"]))
    print("ok mobile data: nothing downloaded and yesterday's mix stays, with its notice")
    toggle_mobile_data(page, True)
    today = wait_ready(page, "mixes", "daily", "2026-12-25")
    assert today["ids"] == waiting["daily"]["ids"]
    wait_ready(page, "next", "daily", "2026-12-26")
    wait_ready(page, "next", "weekly", waiting["weekly"]["key"])
    expect(card(page, "daily")).to_contain_text(msg("mixes.dailyHint"))
    print("ok switch: with mobile data allowed the mixes are downloaded and today's shows")
    toggle_mobile_data(page, False)


def check_failing_song(page):
    visit(page, SATURDAY)
    wait_for(page, lambda: upcoming_mixes(page).get("daily", {}).get("key") == "2026-12-27", "Sunday's mix")
    visible = mixes(page)["daily"]
    assert visible["key"] == "2026-12-26", visible
    mix = upcoming_mixes(page)["daily"]
    target = mix["newIds"][0]
    page.evaluate("([k, v]) => localStorage.setItem(k, v)", [FAIL_VIDEO_KEY, video_of(target)])
    set_net(page, None)
    set_day(page, SATURDAY + timedelta(minutes=2))
    others = [i for i in mix["ids"] if i != target]
    wait_for(page, lambda: has_audio(page, others), "the other songs", 30000)
    wait_for(page, lambda: upcoming_mixes(page)["daily"]["fails"].get(target) == 1, "the first failure")
    assert target in upcoming_mixes(page)["daily"]["ids"] and mixes(page)["daily"] == visible
    # Alone, its next failure could be YouTube being down: it counts only an hour later.
    set_day(page, SATURDAY + timedelta(minutes=15))
    wait_for(page, lambda: target in (saved_mixes(page).get("doubts") or {}), "the doubt")
    assert target in upcoming_mixes(page)["daily"]["ids"]
    set_day(page, SATURDAY + timedelta(minutes=80))
    wait_for(page, lambda: target not in upcoming_mixes(page)["daily"]["ids"], "the song to be dropped")
    assert upcoming_mixes(page)["daily"]["ids"] == others
    visit(page, SUNDAY)
    today = wait_ready(page, "mixes", "daily", "2026-12-27", 10000)
    assert today["ids"] == others, today
    page.evaluate("(k) => localStorage.removeItem(k)", FAIL_VIDEO_KEY)
    print("ok failing song: an hour of failures drops it and the mix shows without it")


def check_monday(page):
    daily = wait_ready(page, "next", "daily", "2026-12-28")
    weekly = upcoming_mixes(page)["weekly"]
    wait_ready(page, "next", "weekly", weekly["key"])
    before = mixes(page)["weekly"]
    page.context.set_offline(True)
    visit(page, NEXT_MONDAY)
    today = wait_ready(page, "mixes", "daily", "2026-12-28", 10000)
    week = wait_ready(page, "mixes", "weekly", weekly["key"], 10000)
    assert today["ids"] == daily["ids"] and week["ids"] == weekly["ids"]
    assert week["key"] != before["key"] and not set(week["newIds"]) & set(before["newIds"])
    for kind, hint in (("daily", "mixes.dailyHint"), ("weekly", "mixes.weeklyHint")):
        expect(card(page, kind)).to_contain_text(msg(hint))
    page.context.set_offline(False)
    print("ok monday: both new mixes show at once, without internet")


def save_as_023(page, old):
    """Leaves the phone as the 0.23 did: only `mixes-v1`; then opens the app again."""
    page.evaluate(
        """async (old) => {
          const done = (r) => new Promise((ok, fail) => {
            r.onsuccess = () => ok(r.result);
            r.onerror = () => fail(r.error);
          });
          const db = await done(indexedDB.open('aske'));
          const kv = db.transaction('kv', 'readwrite').objectStore('kv');
          await done(kv.put({ home: 'device', mixes: old }, 'mixes-v1'));
          await done(kv.delete('mixes-v2'));
          db.close();
        }""",
        {kind: {**mix, "pendingNew": False} for kind, mix in old.items()},
    )
    page.reload()
    page.wait_for_selector(".tabbar")
    open_tab(page, "Playlists")


def check_old_complete(page):
    set_net(page, "cellular")
    old = mixes(page)
    save_as_023(page, {kind: old[kind] for kind in ("daily", "weekly")})
    for kind in ("daily", "weekly"):
        now = wait_ready(page, "mixes", kind, old[kind]["key"], 10000)
        assert now["ids"] == old[kind]["ids"], (kind, now)
        expect(card(page, kind)).to_have_attribute("href", f"/mix/{kind}")
    assert idb(page, "kv", "mixes-v1") is None, "the old data was not cleared"
    print("ok 0.23 complete: its mixes show at once")


def check_old_incomplete(page):
    wait_for(page, lambda: "daily" in upcoming_mixes(page), "a mix not downloaded yet")
    mix = upcoming_mixes(page)["daily"]
    assert not has_audio(page, mix["newIds"])
    old = {k: v for k, v in mix.items() if k != "fails"}
    save_as_023(page, {"daily": {**old, "key": "2026-12-28"}})
    wait_for(page, lambda: upcoming_mixes(page).get("daily", {}).get("ids") == mix["ids"], "the old mix")
    assert "daily" not in mixes(page)
    expect(card(page, "daily")).to_contain_text(msg("mixes.needsWifi"))
    expect(page.locator(".mix-cards a[href='/mix/daily']")).to_have_count(0)
    shot(page, "11-0.23-incompleto")
    set_net(page, None)
    set_day(page, NEXT_MONDAY + timedelta(minutes=1))
    today = wait_ready(page, "mixes", "daily", "2026-12-28")
    assert today["ids"] == mix["ids"], today
    expect(card(page, "daily")).to_have_attribute("href", "/mix/daily")
    assert idb(page, "kv", "mixes-v1") is None
    print("ok 0.23 incomplete: its mix is downloaded first and then shows")


def check_turn_off(page):
    slots = [*mixes(page).values(), *upcoming_mixes(page).values()]
    new_ids = {i for mix in slots for i in mix["newIds"]}
    play_from_library(page)
    page.locator(".icon-btn[aria-label='Ajustes']").first.click()
    page.locator(".settings-row[href='/settings/music']").click()
    switch = page.locator("#mixes-enable")
    switch.scroll_into_view_if_needed()
    expect(switch).to_be_checked()
    shot(page, "07-ajustes")
    page.locator("label[for='mixes-enable']").click()
    page.get_by_role("button", name=msg("mixes.offButton")).click()
    expect(switch).not_to_be_checked()
    wait_for(page, lambda: not mixes(page) and not upcoming_mixes(page), "the mixes to be removed")

    def only_played_left():
        left = [s for i, s in suggestions(page).items() if i in new_ids]
        return all(s["suggestion"]["playedAt"] for s in left)

    wait_for(page, only_played_left, "the unplayed songs to be deleted")
    open_tab(page, "Playlists")
    expect(page.locator(".mix-cards")).to_have_count(0)
    shot(page, "08-sin-mixes")
    page.goto(BASE + "/mix/daily")
    page.wait_for_url("**/playlists")
    print("ok off: no cards, their songs are deleted and /mix/daily goes to Playlists")


def check_nothing_learnt(page):
    play_from_library(page)
    page.locator(".mini-player button[aria-label='%s']" % msg("player.open")).first.click()
    for _ in range(3):
        page.wait_for_timeout(1500)
        page.locator(".np-controls button[aria-label='%s']" % msg("player.next")).click()
    page.wait_for_timeout(1000)
    assert stored(page, "aske:taste-consent-v1") is None
    assert idb(page, "taste") == [], idb(page, "taste")
    print("ok no permission: after listening and skipping, nothing was learnt")


def run(browser):
    net = Network()
    context = browser.new_context(
        viewport=PHONE,
        device_scale_factor=2,
        has_touch=True,
        is_mobile=True,
        locale="es-ES",
        timezone_id="Europe/Madrid",
        service_workers="block",
    )
    context.add_init_script(INIT_SCRIPT)
    context.route("**/*", net.handle)
    page = context.new_page()
    page.clock.install(time=WEDNESDAY)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    set_up_library(page)
    check_first_time(page)
    check_preload(page)
    check_cards(page)
    check_view(page)
    check_play(page)
    check_save(page)
    check_new_day_offline(page)
    check_mobile_data(page)
    check_failing_song(page)
    check_monday(page)
    check_old_complete(page)
    check_old_incomplete(page)
    check_turn_off(page)
    check_nothing_learnt(page)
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
