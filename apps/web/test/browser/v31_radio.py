"""The new radio (v0.27.0): home, recents, editing a station, cuts and what is playing.

The stations are real streams from a small server inside this test, which can be cut or told to
refuse, so the app hears what it would hear from a station that fails. Checks the home screen, the
recents, the name and photo of a station of your own, that a cut comes back by itself, each reason
why it does not with "Try again", and the title the station sends. The screens are also looked at in
es, en and eu at 360 px with large text.

Needs the fakenative build and ffmpeg (see README.md). The stations speak http://, as many do, so the
CSP of the web is off: the APK does not have it either. `--web` keeps it and checks, with the normal
build, the stations that a browser blocks (http:// from an https:// page). Radio Browser is answered by
this test: nothing leaves the machine. The checks can run on their own: `python v31_radio.py home cuts`.
"""

import os
import re
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect

from v9_095 import BASE, HERE, MEDIA, stored, wait_for
from v29_settings_notices import (
    CORS, LANGUAGES, Look, Web, go, home, init_script, msg, new_context, new_page, onboard,
    run_checks, set_language, shot,
)

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots31")
SECURE = "https://aske.test"
BYTES_PER_SECOND = 8000
PHOTO = re.compile("^data:image/jpeg;base64,")
LOGO = "https://logos.test/logo.jpg"
STATIONS = [
    ("Radio Uno", "news,talk", LOGO),
    ("Jazz de Madrugada", "jazz,smooth", ""),
    ("Una emisora con un nombre larguísimo que no cabe de ninguna manera", "pop", ""),
    ("Euskadi Irratia", "basque,news", LOGO),
    ("Rock FM", "rock", "https://logos.test/broken.jpg"),
    ("Clásica", "classical", ""),
]


def tone():
    """Ten minutes of music, more than any check listens. Ogg: Chromium does not start this as live MP3."""
    command = ["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=330:duration=600"]
    command += ["-c:a", "libopus", "-b:a", "64k", "-vbr", "off", "-f", "ogg", "-"]
    return subprocess.run(command, check=True, capture_output=True).stdout


class Stations:
    """Streams at the speed of a live station until it is cut."""

    def __init__(self):
        self.music = tone()
        self.refuse = False
        self.generation = 0
        self.asked = []
        owner = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                owner.serve(self)

            def log_message(self, *_):
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.server.daemon_threads = True
        self.host = f"127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def serve(self, request):
        self.asked.append(request.path)
        if self.refuse:
            return request.send_error(503)
        mine, at = self.generation, 0
        request.send_response(200)
        request.send_header("content-type", "audio/ogg")
        request.end_headers()
        piece = BYTES_PER_SECOND // 4
        try:
            while mine == self.generation:
                request.wfile.write(self.music[at : at + piece])
                at += piece
                # A few seconds at once, as stations do, and then as it sounds.
                time.sleep(0.25 if at > BYTES_PER_SECOND * 3 else 0)
        except OSError:
            pass  # the app hung up

    def cut(self, refuse=True):
        self.refuse = refuse
        self.generation += 1


SERVER = Stations()


def catalog_station(index):
    name, tags, favicon = STATIONS[index]
    return {
        "stationuuid": f"uuid-{index}", "name": name, "url": f"http://{SERVER.host}/{index}",
        "url_resolved": "", "homepage": "", "favicon": favicon, "countrycode": "ES", "tags": tags,
        "codec": "OGG", "bitrate": 64, "hls": 0, "votes": 9, "clickcount": 9, "lastcheckok": 1,
    }


class Air(Web):
    """Also answers Radio Browser and the logos, and lets the streams through."""

    def __init__(self):
        super().__init__()
        self.catalog = True

    def handle(self, route):
        url = urlsplit(route.request.url)
        if url.netloc == SERVER.host:
            return route.continue_()
        if url.hostname == "logos.test":
            if "broken" in url.path:
                return route.fulfill(status=404)
            return route.fulfill(body=self.picture, content_type="image/jpeg")
        if (url.hostname or "").endswith("radio-browser.info"):
            return self.browse(route, url)
        super().handle(route)

    def browse(self, route, url):
        if not self.catalog:
            return route.fulfill(status=503, json={}, headers=CORS)
        body = {}
        if url.path == "/json/servers":
            body = [{"name": "de2.api.radio-browser.info"}]
        elif url.path == "/json/tags":
            body = [{"name": t, "stationcount": 5} for t in ("jazz", "news", "pop", "rock")]
        elif url.path == "/json/countries":
            body = [{"name": "Spain", "iso_3166_1": "ES", "stationcount": 6}]
        elif url.path == "/json/stations/search":
            asked = parse_qs(url.query)
            tag, name = asked.get("tag", [""])[0], asked.get("name", [""])[0].lower()
            body = [
                catalog_station(i) for i, (title, tags, _) in enumerate(STATIONS)
                if tag in tags and name in title.lower()
            ]
        return route.fulfill(json=body, headers=CORS)


def open_app(browser, extra=""):
    SERVER.refuse = False
    net = Air()
    context = new_context(browser, net, init_script(extra=extra), bypass_csp=True)
    page, errors = new_page(context)
    onboard(page)
    go(page, "/radio")
    expect(page.locator(".radio-card").first).to_be_visible()
    return context, page, errors, net


def finish(context, errors):
    context.close()
    assert not errors, errors


# ---------------- What sounds ----------------


def subtitle(page):
    return page.locator(".mini-player")


def fault(page):
    return page.locator(".radio-fault")


def tap_station(page, index):
    page.locator(".radio-card", has_text=STATIONS[index][0]).last.click()


def sounds(page, index):
    """Noted as recent only when it really sounds."""
    recent = stored(page, "aske:radio-recents") or []
    return bool(recent) and recent[0]["key"] == f"uuid-{index}"


def play_station(page, index):
    tap_station(page, index)
    wait_for(page, lambda: sounds(page, index), f"station {index} to sound")
    expect(subtitle(page)).to_contain_text(STATIONS[index][0])


def reconnecting(page):
    expect(subtitle(page)).to_contain_text(msg("radioLive.reconnecting"), timeout=20000)


def hurry(page, seconds, until):
    """Makes the clock run while the network keeps its own pace."""
    for _ in range(seconds // 5):
        if until():
            return
        page.clock.run_for(5000)
        page.wait_for_timeout(40)
    assert until(), f"not after {seconds} s"


def comes_back(page):
    """Slower than `hurry`: a connection that does not sound in 12 s of the clock is given up."""
    for _ in range(12):
        page.clock.run_for(5000)
        page.wait_for_timeout(500)
        if msg("radioLive.reconnecting") not in subtitle(page).inner_text():
            return
    raise AssertionError("it did not come back in a minute")


def failed(page):
    return fault(page).count() == 1


def retry(page, index):
    """The station works again and the button brings it back."""
    SERVER.refuse = False
    asked = len(SERVER.asked)
    fault(page).get_by_role("button", name=msg("radioLive.retry")).click()
    expect(fault(page)).to_have_count(0)
    wait_for(page, lambda: len(SERVER.asked) > asked, "a new connection")
    expect(subtitle(page)).to_contain_text(STATIONS[index][0])
    expect(subtitle(page).get_by_role("button", name=msg("common.pause"))).to_be_visible()


# ---------------- Checks ----------------


def run_home(browser):
    context, page, errors, net = open_app(browser)
    expect(page.locator(".radio-card")).to_have_count(6)
    expect(page.get_by_text(msg("radioHome.favoritesEmpty"))).to_be_visible()
    expect(page.locator(".radio-genre")).to_have_count(8)
    # Without a logo, or with a broken one, its initials.
    page.locator(".radio-card", has_text="Rock FM").scroll_into_view_if_needed()
    expect(page.locator(".radio-card", has_text="Rock FM").locator(".station-initials")).to_have_text("RF")
    expect(page.locator(".radio-card", has_text="Radio Uno").locator("img")).to_have_count(1)
    shot(page, OUT, "home-empty", full=True)
    for index in (0, 1, 2, 3, 5):
        play_station(page, index)
    recents = page.locator(".radio-block", has=page.get_by_text(msg("radioHome.recents"), exact=True))
    names = recents.locator(".radio-card-name").all_text_contents()
    assert names == [STATIONS[i][0] for i in (5, 3, 2, 1)], names
    # One that does not sound is not noted.
    SERVER.refuse = True
    tap_station(page, 4)
    page.wait_for_timeout(800)
    assert not sounds(page, 4), "noted without sounding"
    SERVER.refuse = False
    # Hearts, "See all" and the genres.
    go(page, "/radio/explore?tag=jazz")
    expect(page.locator(".radio-row")).to_have_count(1)
    page.get_by_role("button", name=msg("radio.like")).click()
    expect(page.get_by_role("button", name=msg("radio.unlike"))).to_be_visible()
    page.locator(".radio-chips .chip").first.click()
    expect(page.locator(".radio-row")).to_have_count(6)
    page.locator(".search input").fill("euskadi")
    expect(page.locator(".radio-row")).to_have_count(1)
    go(page, "/radio")
    expect(page.locator(".radio-circle", has_text="Jazz de Madrugada")).to_be_visible()
    shot(page, OUT, "home-full", full=True)
    page.emulate_media(color_scheme="dark")
    shot(page, OUT, "home-dark", full=True)
    page.emulate_media(color_scheme="light")
    recents.get_by_role("button", name=msg("radioHome.clear"), exact=True).click()
    page.locator(".dialog .btn").last.click()
    expect(recents).to_have_count(0)
    assert stored(page, "aske:radio-recents") == []
    context.set_offline(True)
    expect(page.get_by_text(msg("radioHome.popularOffline"))).to_be_visible()
    expect(page.get_by_text(msg("radioHome.genresOffline"))).to_be_visible()
    context.set_offline(False)
    finish(context, errors)
    print("ok home: popular, recents, favourites, genres, search and no internet")


def add_station(page, name):
    page.locator(".radio-add").click()
    page.fill("#st-name", name)
    page.fill("#st-url", f"http://{SERVER.host}/own")
    page.locator(".dialog button[type=submit]").click()
    expect(page.locator(".dialog")).to_have_count(0)


def edit(page, name):
    page.get_by_role("button", name=msg("radioHome.edit", name=name)).click()
    return page.locator(".group-look")


def run_edit(browser):
    context, page, errors, _ = open_app(browser)
    go(page, "/radio/mine")
    add_station(page, "Mi radio")
    page.locator(".radio-row-play").click()
    wait_for(page, lambda: stored(page, "aske:radio-recents"), "it to sound")
    form = edit(page, "Mi radio")
    photo = form.locator("input[type=file]")
    photo.set_input_files({"name": "x.jpg", "mimeType": "image/jpeg", "buffer": b"no photo"})
    expect(form.get_by_role("alert")).to_have_text(msg("radioEdit.badPhoto"))
    photo.set_input_files(os.path.join(MEDIA, "thumb.jpg"))
    expect(form.locator(".group-look-photo img")).to_have_attribute("src", PHOTO)
    expect(form.get_by_role("alert")).to_have_count(0)
    form.locator(".input").fill("  ")
    form.locator("[type=submit]").click()
    expect(form.get_by_role("alert")).to_have_text(msg("radioEdit.nameRequired"))
    form.locator(".input").fill("La de casa")
    shot(page, OUT, "edit")
    form.locator("[type=submit]").click()
    expect(form).to_have_count(0)
    # In the list, in what is playing and in the recents, also after a reload.
    expect(subtitle(page)).to_contain_text("La de casa")
    recent = stored(page, "aske:radio-recents")[0]
    assert recent["name"] == "La de casa" and recent["favicon"].startswith("data:image/jpeg"), recent
    page.reload()
    row = page.locator(".radio-row", has_text="La de casa")
    expect(row.locator("img")).to_have_attribute("src", PHOTO)
    shot(page, OUT, "mine")
    form = edit(page, "La de casa")
    form.get_by_role("button", name=msg("radioEdit.remove")).click()
    form.locator("[type=submit]").click()
    expect(row.locator(".station-initials")).to_have_text("LD")
    finish(context, errors)
    print("ok edit: name and photo, everywhere at once and after a reload")


def run_cuts(browser):
    context, page, errors, _ = open_app(browser)
    play_station(page, 0)
    # A short cut comes back by itself.
    asked = len(SERVER.asked)
    SERVER.cut()
    reconnecting(page)
    shot(page, OUT, "reconnecting")
    expect(fault(page)).to_have_count(0)
    SERVER.refuse = False
    comes_back(page)
    assert len(SERVER.asked) > asked, "it did not connect again"
    # A pause while it tries ends the attempts.
    page.wait_for_timeout(1000)
    SERVER.cut()
    reconnecting(page)
    subtitle(page).get_by_role("button", name=msg("common.pause")).click()
    asked = len(SERVER.asked)
    page.clock.run_for(60000)
    page.wait_for_timeout(300)
    assert len(SERVER.asked) == asked, "it keeps trying after a pause"
    expect(fault(page)).to_have_count(0)
    finish(context, errors)
    print("ok cuts: it comes back by itself, and a pause stops the attempts")


def run_faults(browser):
    context, page, errors, _ = open_app(browser)
    # Heard, and it does not come back in five minutes.
    play_station(page, 0)
    SERVER.cut()
    reconnecting(page)
    hurry(page, 420, lambda: failed(page))
    expect(fault(page)).to_contain_text(msg("radioLive.interrupted"))
    shot(page, OUT, "fault-interrupted")
    retry(page, 0)
    # Never heard.
    SERVER.refuse = True
    tap_station(page, 1)
    hurry(page, 60, lambda: failed(page))
    expect(fault(page)).to_contain_text(msg("radio.streamError"))
    expect(fault(page)).to_contain_text(STATIONS[1][0])
    retry(page, 1)
    wait_for(page, lambda: sounds(page, 1), "it to sound")
    # Without internet for ten minutes.
    context.set_offline(True)
    SERVER.cut()
    reconnecting(page)
    hurry(page, 720, lambda: failed(page))
    expect(fault(page)).to_contain_text(msg("radio.offline"))
    context.set_offline(False)
    retry(page, 1)
    page.wait_for_timeout(1000)
    # Internet back before that: it goes on alone.
    context.set_offline(True)
    SERVER.cut()
    reconnecting(page)
    context.set_offline(False)
    SERVER.refuse = False
    comes_back(page)
    expect(fault(page)).to_have_count(0)
    # The notice can be closed.
    SERVER.cut()
    tap_station(page, 5)
    hurry(page, 60, lambda: failed(page))
    fault(page).get_by_role("button", name=msg("radioLive.close")).click()
    expect(fault(page)).to_have_count(0)
    finish(context, errors)
    print("ok faults: interrupted, unreachable and offline, each with its reason and 'Try again'")


def listen(page, seconds):
    """The clock a bit faster than the music, without looking like a stalled station."""
    for _ in range(seconds // 4):
        page.clock.run_for(4000)
        page.wait_for_timeout(400)


def run_title(browser):
    context, page, errors, _ = open_app(browser, "window.__icyTitle = 'Izaro - Paradisu Zinema';")
    play_station(page, 0)
    expect(subtitle(page)).to_contain_text(msg("radioLive.nowLive", title="Izaro - Paradisu Zinema"))
    shown = page.evaluate("() => JSON.stringify([navigator.mediaSession.metadata.title,"
                          " navigator.mediaSession.metadata.artist])")
    assert "Paradisu Zinema" in shown, shown
    shot(page, OUT, "title")
    page.evaluate("() => { window.__icyTitle = 'Itoiz - Lau teilatu'; }")
    listen(page, 32)
    expect(subtitle(page)).to_contain_text("Itoiz - Lau teilatu")
    page.evaluate("() => { window.__icyTitle = null; }")
    listen(page, 32)
    expect(subtitle(page)).not_to_contain_text("Itoiz")
    finish(context, errors)
    saver = "first('prefs', { dataSaver: true }); window.__icyTitle = 'Izaro - Paradisu Zinema';"
    # `first` keeps what is already there: this one goes before the usual preferences.
    script = init_script().replace("first('prefs'", saver + "\nfirst('prefs'")
    context = new_context(browser, Air(), script, bypass_csp=True)
    page, errors = new_page(context)
    onboard(page)
    go(page, "/radio")
    play_station(page, 0)
    page.wait_for_timeout(500)
    expect(subtitle(page)).not_to_contain_text("Izaro")
    finish(context, errors)
    print("ok title: shown, changed, gone, and not asked with data saver")


def run_look(browser):
    context, page, errors, _ = open_app(browser, "window.__icyTitle = 'Izaro - Paradisu Zinema';")
    for index in (0, 1, 2, 3):
        play_station(page, index)
    go(page, "/radio/mine")
    add_station(page, STATIONS[2][0])
    look = Look(OUT)
    for language in LANGUAGES:
        SERVER.refuse = False
        for name, path in (("home", "/radio"), ("explore", "/radio/explore"), ("mine", "/radio/mine")):
            set_language(page, language, path)
            expect(page.locator(".radio-card, .radio-row").first).to_be_visible()
            page.wait_for_timeout(300)
            look.large(page, f"{language}-{name}")
        page.get_by_role("button", name=msg("radioHome.edit", language, name=STATIONS[2][0])).click()
        expect(page.locator(".group-look")).to_be_visible()
        look.large(page, f"{language}-edit", ".group-look", full=False)
        page.keyboard.press("Escape")
        SERVER.refuse = True
        page.locator(".radio-row-play").first.click()
        hurry(page, 60, lambda: failed(page))
        look.large(page, f"{language}-fault", ".radio-fault", full=False)
    finish(context, errors)
    look.check()
    print("ok look: es, en and eu at 360 px with large text")


# ---------------- In the browser ----------------


class SecureAir(Air):
    """The same app at an https:// address, which is what a browser needs to block http://."""

    def handle(self, route):
        url = urlsplit(route.request.url)
        if url.hostname == "aske.test":
            answer = route.fetch(url=BASE + route.request.url[len(SECURE):])
            return route.fulfill(response=answer)
        if url.netloc == SERVER.host:
            return route.abort()
        super().handle(route)


def run_blocked(browser):
    context = new_context(browser, SecureAir(), init_script())
    page, errors = new_page(context)
    page.goto(SECURE + "/")
    page.get_by_role("button", name=msg("welcome.skip")).click()
    page.locator(".setup-option").nth(0).locator("button.btn").click()
    page.wait_for_selector(".tabbar")
    home(page)
    go(page, "/radio")
    tap_station(page, 0)
    expect(fault(page)).to_contain_text(msg("radio.httpOnly"), timeout=30000)
    expect(fault(page).get_by_role("button", name=msg("radioLive.retry"))).to_be_visible()
    shot(page, OUT, "fault-http-only")
    finish(context, errors)
    print("ok web: a station that the browser blocks says why")


if __name__ == "__main__":
    phone = [run_home, run_edit, run_cuts, run_faults, run_title, run_look]
    run_checks([run_blocked] if "--web" in sys.argv else phone, OUT)
