"""Keeping a suggested song and sharing outside Aske.

The bookmark and its sheet (with and without a playlist playing, choosing one before the download
ends, a failed download and the second try, 100 playlists), the three dots on a suggestion (not
saved, saving, saved), sharing a song and a playlist link, and a shared list opened before the app
is set up. The new screens are also looked at in es, en and eu at 360 px with large text.

Needs the fakenative build (see README.md). Nothing leaves the machine: the Hub is answered by
this test. SHOTS overrides the screenshot folder.
"""

import os
import re
from datetime import datetime
from urllib.parse import quote, urlsplit

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import open_tab, player, set_up_phone_library, stored, wait_downloads, wait_for
from v26_study import CUT, ENLARGE

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots27")
I18N = os.path.join(HERE, "..", "..", "src", "i18n")
LANGUAGES = ["es", "en", "eu"]
NARROW = {"width": 360, "height": 640}
LARGE = 1.3
SONGS = ["song0000001", "song0000002", "song0000003"]
PLAYLIST = "Para estudiar con calma y sin prisas, la de siempre"
LIST_ID = "ABCDEFGHJK"
SHARED_SONGS = [
    {"videoId": "song0000001", "title": "Lau teilatu", "artist": "Itoiz"},
    {
        "videoId": "song0000002",
        "title": "Una canción con un título larguísimo que no cabe de ninguna manera",
        "artist": "Un grupo con un nombre también muy largo",
    },
]
INIT_SCRIPT = """
localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));
localStorage.setItem('aske:taste-consent-v1', JSON.stringify('on'));
if (!localStorage.getItem('aske:prefs'))
  localStorage.setItem('aske:prefs', JSON.stringify({ mixesEnabled: false }));
window.__audios = [];
const NativeAudio = window.Audio;
window.Audio = function (...args) {
  const el = new NativeAudio(...args);
  window.__audios.push(el);
  return el;
};
window.Audio.prototype = NativeAudio.prototype;
"""
# The first player is the main one; it lets go of the old song while the next is prepared.
SOUNDING = "() => { const a = window.__audios[0]; return !a.paused && a.currentTime > 0.1; }"
SEED = """([store, rows]) => new Promise((resolve, reject) => {
  const open = indexedDB.open('aske');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction(store, 'readwrite');
    rows.forEach((row) => tx.objectStore(store).put(row));
    tx.oncomplete = () => { open.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
})"""
ALL = """(store) => new Promise((resolve, reject) => {
  const open = indexedDB.open('aske');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const r = open.result.transaction(store).objectStore(store).getAll();
    r.onsuccess = () => { open.result.close(); resolve(r.result); };
    r.onerror = () => reject(r.error);
  };
})"""


def load_messages(language):
    """The texts of one language, read from the app's own files."""
    suffix = language.capitalize()
    text = open(os.path.join(I18N, f"{language}.ts"), encoding="utf-8").read()
    for name in ("playback", "recommend", "share", "stats"):
        part = open(os.path.join(I18N, f"{name}.ts"), encoding="utf-8").read()
        part = part.split(f"export const {name}{suffix}")[1]
        text += "\n" + part.split("\nexport const ")[0]
    pattern = r"^\s*'([\w.]+)':\s*\n?\s*'((?:[^'\\]|\\.)*)',?$"
    return {m.group(1): m.group(2).replace("\\'", "'") for m in re.finditer(pattern, text, re.M)}


MESSAGES = {language: load_messages(language) for language in LANGUAGES}


def msg(key, language="es", **values):
    text = MESSAGES[language][key]
    for name, value in values.items():
        text = text.replace("{%s}" % name, value)
    return text


class Hub(Network):
    """Also answers the shared lists."""

    def handle(self, route):
        path = urlsplit(route.request.url).path
        headers = {
            "access-control-allow-origin": "*",
            "access-control-allow-headers": "*",
            "access-control-allow-methods": "*",
        }
        if "/hub/v1/lists" in path:
            if route.request.method == "OPTIONS":
                return route.fulfill(status=204, headers=headers)
            expires = 4102444800000
            if route.request.method == "POST":
                body = {"id": LIST_ID, "deleteKey": "key", "expiresAt": expires}
            else:
                body = {"id": LIST_ID, "name": "Verano", "songs": SHARED_SONGS,
                        "createdAt": 1, "expiresAt": expires}
            return route.fulfill(json=body, headers=headers)
        super().handle(route)


class Look:
    def __init__(self, page):
        self.page = page
        self.cut = []

    def shot(self, name):
        self.page.wait_for_timeout(400)
        self.page.screenshot(
            path=os.path.join(OUT, f"{name}.png"), style=".toasts { display: none !important; }"
        )

    def large(self, scope, name):
        """360 px and large text: screenshot and list of cut texts."""
        self.page.set_viewport_size(NARROW)
        self.page.evaluate(ENLARGE, LARGE)
        self.shot(name)
        cut = self.page.evaluate(CUT, scope)
        # Texts that end in "…" on purpose.
        self.cut += [f"{name}: {line}" for line in cut if "ellipsis" not in line]
        wide = self.page.evaluate("() => document.documentElement.scrollWidth")
        if wide > NARROW["width"]:
            self.cut.append(f"{name}: the page scrolls sideways ({wide} px)")
        self.page.set_viewport_size(PHONE)


def current_id(page):
    return player(page).get("currentId")


def video_of(track_id):
    return track_id[len("sg-") :]


def all_rows(page, store):
    return page.evaluate(ALL, store)


def saved_track(page, video):
    return next((t for t in all_rows(page, "tracks") if t["sourceRef"] == video), None)


def playlist_row(page, playlist_id):
    return next(p for p in all_rows(page, "playlists") if p["id"] == playlist_id)


def open_app(page, path="/"):
    page.goto(BASE + path)
    page.wait_for_selector(".tabbar")
    expect(page.locator(".boot-splash")).to_have_count(0)


def go(page, path):
    """Inside the app, so that the music goes on."""
    page.evaluate("(path) => history.pushState({}, '', path)", path)


def open_player(page, language="es"):
    if page.locator(".now-playing").count() == 0:
        page.locator(".mini-player button[aria-label='%s']" % msg("player.open", language)).click()
    expect(page.locator(".now-playing")).to_be_visible()


def close_player(page, language="es"):
    page.locator("button[aria-label='%s']" % msg("player.minimize", language)).click()


def bookmark(page, key, language="es"):
    return page.locator(".np-swipe button[aria-label='%s']" % msg(key, language))


def assert_lit(button):
    expect(button).to_have_attribute("aria-pressed", "true")
    expect(button).to_have_class(re.compile(r"\bon\b"))
    expect(button).to_be_enabled()
    expect(button.locator("svg")).to_have_attribute("fill", "currentColor")


def assert_outline(button):
    expect(button).to_have_attribute("aria-pressed", "false")
    expect(button.locator("svg")).to_have_attribute("fill", "none")


def next_song(page, language="es"):
    before = current_id(page)
    page.locator(".np-controls button[aria-label='%s']" % msg("player.next", language)).click()
    wait_for(page, lambda: current_id(page) != before, "the next song")


def next_new_suggestion(page, used):
    """Skips to a suggestion that has not been kept yet and waits until it plays."""
    for _ in range(20):
        track = current_id(page)
        if track.startswith("sg-") and track not in used:
            # The button already says "pause" while the song is still being prepared.
            wait_for(page, lambda: page.evaluate(SOUNDING), "the suggestion to sound")
            assert current_id(page) == track, "the suggestion was skipped"
            used.add(track)
            return track
        next_song(page)
    raise AssertionError("no new suggestion came up while skipping")


def start_similar(page):
    open_player(page)
    spark = page.locator(".np-swipe button[aria-label='%s']" % msg("similar.button"))
    if spark.get_attribute("aria-pressed") != "true":
        spark.click()
    wait_for(page, lambda: player(page).get("suggested"), "suggestions")


def play_library(page):
    open_tab(page, "Biblioteca")
    page.locator(".track").first.locator(".track-main").click()
    start_similar(page)


def play_playlist(page):
    go(page, "/playlist/p-keep")
    page.locator(".track").first.locator(".track-main").click()
    wait_for(page, lambda: player(page).get("currentId"), "playback")
    start_similar(page)


def keep_sheet(page):
    return page.locator(".keep-sheet")


def keep_only(page, language="es"):
    keep_sheet(page).get_by_role("button", name=msg("similar.keepOnlyLibrary", language)).click()
    expect(keep_sheet(page)).to_have_count(0)


def set_up(page):
    page.goto(BASE + "/")
    set_up_phone_library(page)
    for video in SONGS:
        page.fill(".dl-search input", f"https://www.youtube.com/watch?v={video}")
        page.press(".dl-search input", "Enter")
        button = page.locator(".dl-link .btn.primary")
        if button.count():
            button.click()
        wait_downloads(page, SONGS[: SONGS.index(video) + 1])
    ids = [t["id"] for t in all_rows(page, "tracks")]
    playlists = [
        {"id": "p-keep", "name": PLAYLIST, "description": "", "trackIds": ids,
         "createdAt": 1, "updatedAt": 1},
        {"id": "p-other", "name": "Viaje", "description": "", "trackIds": [],
         "createdAt": 2, "updatedAt": 2},
    ]
    page.evaluate(SEED, ["playlists", playlists])
    file_track = dict(all_rows(page, "tracks")[0])
    file_track.update(id="t-file", title="Grabación del ensayo", artist="Los del local",
                      source="file", sourceRef=None)
    page.evaluate(SEED, ["tracks", [file_track]])
    open_app(page)


def check_without_playlist(page, look, used):
    play_library(page)
    track = next_new_suggestion(page, used)
    assert_outline(bookmark(page, "similar.keep"))
    bookmark(page, "similar.keep").click()
    sheet = keep_sheet(page)
    expect(sheet).to_be_visible()
    expect(sheet.locator(".keep-featured")).to_have_count(0)
    expect(sheet.locator(".keep-list .menu-item")).to_have_count(3)  # new + the two playlists
    for index in (1, 2):
        row = sheet.locator(".keep-list .menu-item").nth(index)
        expect(row.locator("img, svg").first).to_be_visible()
    look.shot("01-sheet-without-playlist")
    keep_only(page)
    assert_lit(page.locator(".np-swipe button[aria-pressed='true']").last)
    wait_for(page, lambda: saved_track(page, video_of(track)), "the song in the library")
    expect(bookmark(page, "similar.keepSaved")).to_be_visible()
    assert_lit(bookmark(page, "similar.keepSaved"))
    assert current_id(page) == track, "keeping changed the song"
    assert all(not p["trackIds"] or saved_track(page, video_of(track))["id"] not in p["trackIds"]
               for p in all_rows(page, "playlists")), "only the library, but it is in a playlist"
    # Escape does the same as "only in the library" (and, as before, minimises the player too).
    bookmark(page, "similar.keepSaved").click()
    expect(sheet).to_contain_text(msg("similar.keepSaved"))
    page.keyboard.press("Escape")
    expect(sheet).to_have_count(0)
    expect(page.locator(".now-playing")).to_have_count(0)
    print("ok without playlist: sheet at once, bookmark lit while saving and once saved")


def pause_clock(page):
    """Stops the app's timers, and with them the download of the fake phone."""
    now = page.evaluate("() => Date.now()")
    page.clock.pause_at(datetime.fromtimestamp(now / 1000 + 0.5))


def tap(locator):
    """A click while the clock is paused: Playwright cannot tell that the element has stopped."""
    expect(locator).to_be_visible()
    locator.page.wait_for_timeout(600)
    locator.click(force=True)


def check_choose_before_end(page, look, used):
    play_playlist(page)
    track = next_new_suggestion(page, used)
    video = video_of(track)
    pause_clock(page)
    bookmark(page, "similar.keep").click()
    sheet = keep_sheet(page)
    featured = sheet.locator(".keep-list > .menu-item").first
    expect(featured).to_have_class(re.compile("keep-featured"))
    expect(featured).to_contain_text(msg("similar.keepAddTo", name=PLAYLIST))
    expect(featured).to_contain_text(msg("similar.keepPlaying"))
    expect(sheet).to_contain_text(msg("similar.keepSaving"))
    assert saved_track(page, video) is None, "the download already ended"
    page.screenshot(path=os.path.join(OUT, "02-sheet-playing-a-playlist.png"))
    tap(featured)
    expect(sheet).to_have_count(0)
    expect(page.locator(".toast", has_text=msg("similar.keepQueued", name=PLAYLIST))).to_be_visible()
    pending = stored(page, "aske:keep-pending-v1")
    assert [(p["videoId"], p["playlistId"]) for p in pending] == [(video, "p-keep")], pending
    assert_lit(bookmark(page, "similar.keepSaving"))
    check_menu_saving(page, look)
    page.clock.resume()
    wait_for(page, lambda: saved_track(page, video), "the song in the library")
    new_id = saved_track(page, video)["id"]
    wait_for(page, lambda: new_id in playlist_row(page, "p-keep")["trackIds"], "the playlist")
    wait_for(page, lambda: not stored(page, "aske:keep-pending-v1"), "no pending song")
    assert playlist_row(page, "p-keep")["trackIds"][-1] == new_id, "not added at the end"
    assert_lit(bookmark(page, "similar.keepSaved"))
    bookmark(page, "similar.keepSaved").click()
    mark = featured.locator("svg[aria-label]")
    expect(mark).to_be_visible()
    expect(featured).to_have_attribute("aria-disabled", "true")
    featured.click(force=True)  # it does nothing
    expect(sheet).to_be_visible()
    keep_only(page)
    close_player(page)
    print("ok playlist playing: featured first, chosen before the end and filled in afterwards")


# Makes the fake phone fail the download of one video, like a removed one.
FAIL_DOWNLOAD = """(video) => {
  window.__fakeNative.calls.push = function (entry) {
    if (entry === `download ${video}`) {
      throw Object.assign(new Error('ERROR: [youtube] Video unavailable'),
        { code: 'download_failed' });
    }
    return Array.prototype.push.call(this, entry);
  };
}"""


def check_failure_and_retry(page, used):
    play_library(page)
    track = next_new_suggestion(page, used)
    video = video_of(track)
    title = page.locator(".np-swipe .np-title").first.inner_text().strip()
    page.evaluate(FAIL_DOWNLOAD, video)
    bookmark(page, "similar.keep").click()
    keep_only(page)
    failed = page.locator(".toast.error", has_text=msg("similar.keepFailed", title=title))
    expect(failed).to_be_visible(timeout=20000)
    assert_outline(bookmark(page, "similar.keep"))
    assert saved_track(page, video) is None
    page.evaluate("() => delete window.__fakeNative.calls.push")
    bookmark(page, "similar.keep").click()
    keep_only(page)
    wait_for(page, lambda: saved_track(page, video), "the song after the second try", 20000)
    assert_lit(bookmark(page, "similar.keepSaved"))
    close_player(page)
    print("ok failure: notice, the bookmark goes back to outline and the second try saves it")


def open_menu(page, language="es", paused=False):
    more = page.locator(".now-playing button[aria-label='%s']" % msg("common.more", language))
    if paused:
        tap(more)
    else:
        more.click()
    sheet = page.locator(".sheet").last
    expect(sheet).to_be_visible()
    return sheet


def close_sheet(page):
    page.locator(".backdrop").last.click(position={"x": 8, "y": 8})


def suggestion_items(sheet, first, language="es"):
    keys = [first, "track.playNext", "track.addToQueue", "track.addToPlaylist", "shareOut.menu"]
    expect(sheet.locator(".menu-item")).to_have_count(len(keys))
    for index, key in enumerate(keys):
        expect(sheet.locator(".menu-item").nth(index)).to_contain_text(msg(key, language))


def check_menu_saving(page, look):
    sheet = open_menu(page, paused=True)
    suggestion_items(sheet, "similar.keepSaving")
    page.screenshot(path=os.path.join(OUT, "03-menu-saving.png"))
    page.locator(".backdrop").last.click(position={"x": 8, "y": 8}, force=True)
    expect(page.locator(".sheet")).to_have_count(0)


def check_menu_states(page, look, used):
    """Not saved, then the menu stays open while the download ends and turns into the normal one."""
    play_library(page)
    track = next_new_suggestion(page, used)
    sheet = open_menu(page)
    suggestion_items(sheet, "similar.keep")
    look.shot("04-menu-not-saved")
    sheet.locator(".menu-item", has_text=msg("track.addToQueue")).click()
    expect(page.locator(".sheet")).to_have_count(0)
    assert track in player(page)["queue"], "not in the queue"
    pause_clock(page)
    tap(open_menu(page, paused=True).locator(".menu-item", has_text=msg("track.addToPlaylist")))
    tap(keep_sheet(page).get_by_role("button", name=msg("similar.keepOnlyLibrary")))
    expect(keep_sheet(page)).to_have_count(0)
    sheet = open_menu(page, paused=True)
    suggestion_items(sheet, "similar.keepSaving")
    page.clock.resume()
    expect(sheet.locator(".menu-item.danger")).to_be_visible(timeout=15000)
    expect(sheet.locator(".menu-item", has_text=msg("track.like"))).to_be_visible()
    look.shot("05-menu-saved")
    close_sheet(page)
    saved_id = saved_track(page, video_of(track))["id"]
    sheet = open_menu(page)
    sheet.locator(".menu-item", has_text=msg("track.like")).click()
    wait_for(page, lambda: saved_track(page, video_of(track))["likedAt"], "the like")
    assert saved_track(page, video_of(track))["id"] == saved_id
    close_player(page)
    print("ok menu: not saved, saving and saved; it changes by itself when the download ends")


def shared_texts(page):
    return page.evaluate("() => window.__sharedTexts || []")


def share_from_menu(page, sheet, button_key, language="es"):
    sheet.locator(".menu-item", has_text=msg("shareOut.menu", language)).click()
    share = page.locator(".sheet").last
    expect(share).to_contain_text(msg("shareOut.spotifyHint", language))
    share.get_by_role("button", name=msg(button_key, language)).click()
    expect(page.locator(".sheet")).to_have_count(0)
    return shared_texts(page)[-1]


def check_share_song(page):
    open_app(page)
    open_tab(page, "Biblioteca")
    rows = page.locator(".track")
    youtube = rows.filter(has_text="Song song0000001").first
    more = msg("common.more")
    youtube.get_by_role("button", name=more).click()
    sheet = page.locator(".sheet").last
    text = share_from_menu(page, sheet, "shareOut.youtube")
    assert "Song song0000001" in text, text
    assert text.endswith("https://www.youtube.com/watch?v=song0000001"), text
    youtube.get_by_role("button", name=more).click()
    text = share_from_menu(page, page.locator(".sheet").last, "shareOut.spotify")
    link = text.split()[-1]
    assert link.startswith("https://open.spotify.com/search/") and "song0000001" in link, text
    local = rows.filter(has_text="Grabación del ensayo").first
    local.get_by_role("button", name=more).click()
    page.locator(".sheet .menu-item", has_text=msg("shareOut.menu")).click()
    expect(page.locator(".sheet").last).to_contain_text(msg("shareOut.searchHint"))
    page.get_by_role("button", name=msg("shareOut.youtubeSearch")).click()
    expect(page.locator(".sheet")).to_have_count(0)
    query = quote("Grabación del ensayo Los del local", safe="")
    assert shared_texts(page)[-1].endswith(f"results?search_query={query}"), shared_texts(page)[-1]
    print("ok share song: YouTube, Spotify search and the search of a song from a file")


def check_share_playlist(page, look):
    open_app(page, "/playlist/p-keep")
    page.locator(".page .icon-btn[title='%s']" % msg("common.more")).first.click()
    page.locator(".sheet .menu-item", has_text=msg("share.button")).first.click()
    sheet = page.locator(".sheet").last
    button = sheet.get_by_role("button", name=msg("share.shareLink"))
    expect(button).to_be_visible()
    expect(sheet).to_contain_text(msg("share.intro"))
    button.click()
    wait_for(page, lambda: shared_texts(page), "the shared link")
    assert shared_texts(page)[-1].endswith(f"#list={LIST_ID}"), shared_texts(page)
    look.large(".sheet", "06-share-playlist")
    close_sheet(page)
    print("ok share playlist: the link goes to the share menu of the phone")


def check_hundred_playlists(page, look, used):
    rows = [{"id": f"p-{n}", "name": f"Lista número {n}", "description": "", "trackIds": [],
             "createdAt": 10 + n, "updatedAt": 10 + n} for n in range(98)]
    page.evaluate(SEED, ["playlists", rows])
    open_app(page)
    play_playlist(page)
    next_new_suggestion(page, used)
    bookmark(page, "similar.keep").click()
    sheet = keep_sheet(page)
    expect(sheet.locator(".keep-list .menu-item")).to_have_count(101)
    page.set_viewport_size(NARROW)
    only = sheet.get_by_role("button", name=msg("similar.keepOnlyLibrary"))
    expect(only).to_be_in_viewport(ratio=1)
    sheet.locator(".keep-list").evaluate("e => e.scrollTo(0, e.scrollHeight)")
    expect(sheet.locator(".keep-list .menu-item").last).to_be_in_viewport(ratio=0.9)
    expect(only).to_be_in_viewport(ratio=1)
    look.shot("07-sheet-100-playlists")
    page.set_viewport_size(PHONE)
    keep_only(page)
    close_player(page)
    print("ok 100 playlists: the list scrolls and 'only in the library' stays in sight")


def set_language(page, language):
    page.evaluate("(l) => localStorage.setItem('aske:language', JSON.stringify(l))", language)
    open_app(page)
    open_player(page, language)


def look_suggestion_screens(page, look, used):
    """Menu and share sheet of an unsaved suggestion, and then its keep sheet."""
    play_playlist(page)
    track = next_new_suggestion(page, used)
    for language in LANGUAGES:
        set_language(page, language)
        assert current_id(page) == track, "the suggestion was not restored"
        sheet = open_menu(page, language)
        suggestion_items(sheet, "similar.keep", language)
        look.large(".sheet", f"{language}-menu-suggestion")
        sheet.locator(".menu-item", has_text=msg("shareOut.menu", language)).click()
        look.large(".sheet", f"{language}-share-song")
        close_sheet(page)
    set_language(page, "es")
    bookmark(page, "similar.keep").click()
    keep_only(page)
    wait_for(page, lambda: saved_track(page, video_of(track)), "the song in the library", 20000)
    for language in LANGUAGES:
        set_language(page, language)
        bookmark(page, "similar.keepSaved", language).click()
        expect(keep_sheet(page)).to_contain_text(msg("similar.keepSaved", language))
        look.large(".sheet", f"{language}-keep-sheet")
        keep_only(page, language)
    set_language(page, "es")
    close_player(page)
    print("ok looked at the menu, share and keep sheets in es, en and eu at 360 px, large text")


def check_shared_list(browser, look):
    """A friend's link opened before the app is set up, in the three languages."""
    locales = {"es": "es-ES", "en": "en-US", "eu": "eu-ES"}
    for language, locale in locales.items():
        context, page, errors = new_page(browser, Hub(), locale)
        look.page = page
        page.goto(f"{BASE}/#list={LIST_ID}")
        expect(page.locator(".social-shared")).to_be_visible()
        expect(page.locator(".boot-splash")).to_have_count(0)
        expect(page.locator(".social-shared")).to_contain_text(msg("shared.openHint", language))
        for song in SHARED_SONGS:
            title = song["title"]
            youtube = page.get_by_role("link", name=msg("shared.openYoutube", language, title=title))
            expect(youtube).to_have_attribute(
                "href", f"https://www.youtube.com/watch?v={song['videoId']}")
            spotify = page.get_by_role("link", name=msg("shared.openSpotify", language, title=title))
            expect(spotify).to_have_attribute(
                "href", re.compile(r"^https://open\.spotify\.com/search/"))
        watch = page.locator(".social-watch a")
        expect(watch).to_have_attribute(
            "href", "https://www.youtube.com/watch_videos?video_ids=song0000001,song0000002")
        assert page.locator(".page").bounding_box()["x"] >= 12, "the list touches the edge"
        look.large(".page", f"{language}-shared-list")
        context.close()
        assert not errors, errors
    print("ok shared list before the set up: YouTube and Spotify per song, in es, en and eu")


def new_page(browser, net, locale="es-ES"):
    context = browser.new_context(
        viewport=PHONE,
        device_scale_factor=2,
        has_touch=True,
        is_mobile=True,
        locale=locale,
        service_workers="block",
    )
    context.add_init_script(INIT_SCRIPT)
    context.route("**/*", net.handle)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    return context, page, errors


def run(browser):
    net = Hub()
    context, page, errors = new_page(browser, net)
    page.clock.install()
    look = Look(page)
    used = set()
    set_up(page)
    check_without_playlist(page, look, used)
    check_choose_before_end(page, look, used)
    check_failure_and_retry(page, used)
    check_menu_states(page, look, used)
    check_share_song(page)
    check_share_playlist(page, look)
    look_suggestion_screens(page, look, used)
    check_hundred_playlists(page, look, used)
    context.close()
    assert not errors, errors
    check_shared_list(browser, look)
    assert not look.cut, "cut or overlapping:\n" + "\n".join(look.cut)


def main():
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
        )
        try:
            run(browser)
        finally:
            browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
