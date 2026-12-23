"""The daily and weekly mixes (Android): cards in Playlists, the mix view, downloading ahead on
Wi-Fi only, saving as a playlist, the day and Monday changes and turning them off.

Needs the fakenative build (see README.md). Playwright's clock sets the day, and
`aske:test-net` sets what the phone says about the network. SHOTS overrides the screenshot folder.
"""

import os
from datetime import datetime, timedelta, timezone

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import jobs, open_tab, player, set_up_phone_library, stored, wait_downloads, wait_for
from v18_similar import VIDEO_IDS, calls, current_id, downloaded_suggestions, msg, video_of

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots22")
NARROW = {"width": 360, "height": 780}
NET_KEY = "aske:test-net"
MADRID = timezone(timedelta(hours=1))
WEDNESDAY = datetime(2026, 12, 23, 10, 0, tzinfo=MADRID)
THURSDAY = WEDNESDAY + timedelta(days=1)
NEXT_MONDAY = WEDNESDAY + timedelta(days=5)
DAILY_NEW = 4  # half of the 8 songs of the library
# The app asks for 15, but takes at most 2 per artist and the fake phone only knows 3 artists.
WEEKLY_NEW = 6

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


def mixes(page):
    return (idb(page, "kv", "mixes-v1") or {}).get("mixes") or {}


def suggestions(page):
    return idb(page, "kv", "similar-v1") or {}


def has_audio(page, ids):
    stored_songs = suggestions(page)
    return all(stored_songs.get(i, {}).get("locations", {}).get("device") for i in ids)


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
    assert len(daily["newIds"]) == DAILY_NEW and not daily["pendingNew"], daily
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


def check_preload(page):
    daily, weekly = mixes(page)["daily"], mixes(page)["weekly"]
    new_ids = daily["newIds"] + weekly["newIds"]
    wait_for(page, lambda: has_audio(page, new_ids), "the downloads ahead", 40000)
    order = [c.split(" ", 1)[1] for c in calls(page) if c.startswith("download rel")]
    assert order[:DAILY_NEW] == [video_of(i) for i in daily["newIds"]], f"today's first: {order}"
    assert sorted(order) == sorted(video_of(i) for i in new_ids), order
    print(f"ok preload: the {len(new_ids)} new songs are downloaded on Wi-Fi, today's first")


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


def check_new_day(page):
    before = mixes(page)
    play_from_library(page)
    set_day(page, THURSDAY)
    wait_for(page, lambda: mixes(page)["daily"]["key"] == "2026-12-24", "Thursday's mix")
    after = mixes(page)
    old = set(before["daily"]["newIds"])
    assert not old & set(after["daily"]["newIds"]), "yesterday's new songs came back"
    assert after["weekly"] == before["weekly"], "the weekly mix changed on a Thursday"
    wait_for(page, lambda: not old & set(suggestions(page)), "yesterday's songs to be deleted")
    wait_for(page, lambda: has_audio(page, after["daily"]["newIds"]), "today's downloads", 30000)
    print("ok new day: a new daily mix, yesterday's songs deleted, the weekly one stays")


def check_monday_without_wifi(page):
    before = mixes(page)
    page.evaluate("(k) => localStorage.setItem(k, 'cellular')", NET_KEY)
    set_day(page, NEXT_MONDAY)
    wait_for(page, lambda: mixes(page)["weekly"]["key"] == "2026-12-28", "Monday's mix")
    after = mixes(page)
    assert after["daily"]["key"] == "2026-12-28", after["daily"]
    assert not set(before["weekly"]["newIds"]) & set(after["weekly"]["newIds"]), "same songs"
    page.wait_for_timeout(4000)
    fresh = after["daily"]["newIds"] + after["weekly"]["newIds"]
    early = {video_of(i) for i in fresh} & downloaded_suggestions(page)
    assert not early, f"downloaded ahead without Wi-Fi: {early}"
    print(f"ok monday without Wi-Fi: both mixes are new and none of the {len(fresh)} is downloaded")
    # The last new one: far from anything downloaded just before its turn.
    target = [i for i in after["weekly"]["ids"] if i in after["weekly"]["newIds"]][-1]
    check_play_new(page, "weekly", target)
    assert video_of(target) in downloaded_suggestions(page)
    print("ok play without Wi-Fi: the song is downloaded when it is played")
    page.evaluate("(k) => localStorage.removeItem(k)", NET_KEY)


def check_turn_off(page):
    new_ids = set(mixes(page)["daily"]["newIds"] + mixes(page)["weekly"]["newIds"])
    play_from_library(page)
    page.locator(".icon-btn[aria-label='Ajustes']").first.click()
    switch = page.locator("#mixes-enable")
    switch.scroll_into_view_if_needed()
    expect(switch).to_be_checked()
    shot(page, "07-ajustes")
    page.locator("label[for='mixes-enable']").click()
    page.get_by_role("button", name=msg("mixes.offButton")).click()
    expect(switch).not_to_be_checked()
    wait_for(page, lambda: mixes(page) == {}, "the mixes to be removed")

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
    wait_for(page, lambda: len(mixes(page)) == 2, "both mixes")
    check_preload(page)
    check_cards(page)
    check_view(page)
    check_play(page)
    check_save(page)
    check_new_day(page)
    check_monday_without_wifi(page)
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
