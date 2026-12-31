"""v0.16: lyrics from LRCLIB (answered by the test), cached, and the setting that turns them off.

Needs the fakenative build (see README.md). Nothing leaves the machine: LRCLIB is answered here,
and the helpers of v9_095.py answer the Hub and the pictures. SHOTS overrides the screenshot folder.
"""

import os

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import open_tab, set_up_phone_library, wait_downloads, wait_for

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots16")
VIDEO_ID = "lyrics00001"
TRACK_SECONDS = 4  # what the fake downloader reports as the song length
LINES = ["First line", "Second line", "Third line", "Last line"]
# The app shows lyrics as plain text when they run more than 3 s past the end of the song.
LINE_SECONDS = [0, 2, 4, 6]

# The consent sheet would otherwise open by itself and cover the screen.
INIT_SCRIPT = """localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));"""


def lrc():
    return "\n".join(f"[00:{s:02d}.00]{text}" for s, text in zip(LINE_SECONDS, LINES))


class Lrclib:
    """Plays LRCLIB: no direct match, one synced answer in the search, or no network at all."""

    def __init__(self):
        self.requests = []
        self.offline = False

    def handle(self, route):
        url = route.request.url
        self.requests.append(url)
        if self.offline:
            return route.abort()
        headers = {"access-control-allow-origin": "*"}
        if "/api/get" in url:
            return route.fulfill(status=404, json={}, headers=headers)
        found = [
            {
                "syncedLyrics": lrc(),
                "plainLyrics": "\n".join(LINES),
                "instrumental": False,
                "duration": TRACK_SECONDS,
                "artistName": "Band",
            }
        ]
        route.fulfill(json=found, headers=headers)


def shot(page, name):
    page.wait_for_timeout(500)
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=".toasts { display: none !important; }")


def download_song(page):
    open_tab(page, "Descargar")
    page.fill(".dl-search input", f"https://www.youtube.com/watch?v={VIDEO_ID}")
    page.press(".dl-search input", "Enter")
    link_button = page.locator(".dl-link .btn.primary")
    if link_button.count():
        link_button.click()
    wait_downloads(page, [VIDEO_ID])


def open_big_player(page):
    open_tab(page, "Biblioteca")
    page.locator(".track").first.click()
    page.locator(".mini-player .open-area").click()
    expect(page.locator(".now-playing")).to_be_visible()


def current_line(page):
    current = page.locator(".lyrics-line.current")
    return current.inner_text() if current.count() else None


def check_synced_lines(page):
    card = page.locator(".lyrics-card")
    expect(card).to_be_visible(timeout=15000)
    expect(card.locator(".lyrics-line")).to_have_count(len(LINES))
    wait_for(page, lambda: current_line(page) == LINES[0], "the first line highlighted")
    shot(page, "01-letra")
    wait_for(page, lambda: current_line(page) == LINES[1], "the second line highlighted")
    print("ok lyrics: synced lines appear and the highlighted one follows the song")


def check_tap_to_seek(page):
    page.locator(".lyrics-line", has_text=LINES[-1]).click()
    wait_for(page, lambda: current_line(page) == LINES[-1], "the last line after tapping it")
    shot(page, "02-salto")
    print("ok lyrics: tapping a line jumps to its time")


def check_credit_and_title(page, auto_fake):
    expect(page.locator(".lyrics-credit")).to_contain_text("LRCLIB")
    titles = [n and n.get("title") for n in auto_fake]
    assert any("Song" in (t or "") for t in titles), titles
    print("ok auto: setNowPlaying was called with the song title")


def check_cache(context, net, lrclib):
    page = context.pages[0]
    asked = len(lrclib.requests)
    lrclib.offline = True
    page.reload()
    open_big_player_if_needed(page)
    expect(page.locator(".lyrics-card .lyrics-line").first).to_be_visible(timeout=15000)
    assert len(lrclib.requests) == asked, lrclib.requests[asked:]
    shot(page, "03-desde-cache")
    print("ok cache: after a reload the lyrics come from the device, LRCLIB is not asked")


def open_big_player_if_needed(page):
    page.wait_for_selector(".tabbar")
    if page.locator(".mini-player .open-area").count() == 0:
        open_tab(page, "Biblioteca")
        page.locator(".track").first.click()
    page.locator(".mini-player .open-area").click()
    expect(page.locator(".now-playing")).to_be_visible()


def check_turn_off(page, lrclib):
    page.get_by_role("button", name="Minimizar").click()
    page.locator(".icon-btn[aria-label='Ajustes']").first.click()
    page.locator(".settings-row[href='/settings/music']").click()
    page.get_by_role("switch", name="Mostrar letras").uncheck()
    asked = len(lrclib.requests)
    page.locator(".mini-player .open-area").click()
    expect(page.locator(".now-playing")).to_be_visible()
    page.wait_for_timeout(1000)
    expect(page.locator(".lyrics-card")).to_have_count(0)
    assert len(lrclib.requests) == asked
    shot(page, "04-apagadas")
    print("ok setting: with lyrics off the panel is gone and nothing is requested")


def run(browser):
    net, lrclib = Network(), Lrclib()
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
    context.route("https://lrclib.net/api/**", lrclib.handle)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE + "/")
    set_up_phone_library(page)
    download_song(page)
    open_big_player(page)
    check_synced_lines(page)
    check_tap_to_seek(page)
    now_playing = page.evaluate("() => window.__fakeAuto && [window.__fakeAuto.nowPlaying]")
    check_credit_and_title(page, now_playing or [])
    check_cache(context, net, lrclib)
    check_turn_off(page, lrclib)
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
