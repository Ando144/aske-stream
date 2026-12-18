"""v0.18: volume levelling (measured on play) and the crossfade between songs.

Needs the fakenative build (see README.md) and ffmpeg. Two 10 s songs, one loud and one quiet, are
served by this test in place of the fake downloader's song. SHOTS overrides the screenshot folder.
"""

import os
import subprocess
import tempfile

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network, read
from v9_095 import open_tab, set_up_phone_library, wait_downloads, wait_for

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots17")
VIDEO_IDS = ["loud0000001", "quiet000001"]
SONG_SECONDS = 10

# The consent sheet would otherwise open by itself; Audio is wrapped to watch the crossfade tail.
INIT_SCRIPT = """
localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));
window.__audios = [];
const NativeAudio = window.Audio;
window.Audio = function (...args) {
  const el = new NativeAudio(...args);
  window.__audios.push(el);
  return el;
};
window.Audio.prototype = NativeAudio.prototype;
"""


def make_song(folder, name, gain_db):
    path = os.path.join(folder, name)
    source = f"sine=frequency=330:duration={SONG_SECONDS}"
    command = ["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", source, "-af", f"volume={gain_db}dB"]
    subprocess.run(command + ["-c:a", "libopus", "-b:a", "32k", path], check=True)
    return read(path)


class TwoSongs(Network):
    """The first song asked for is the loud one, the second the quiet one."""

    def __init__(self, loud, quiet):
        super().__init__()
        self.songs = [loud, quiet]
        self.asked = 0

    def handle(self, route):
        if route.request.url.endswith("/test-media/song.webm"):
            body = self.songs[min(self.asked, 1)]
            self.asked += 1
            return route.fulfill(body=body, content_type="audio/webm")
        super().handle(route)


def shot(page, name):
    page.wait_for_timeout(500)
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=".toasts { display: none !important; }")


def download_songs(page):
    open_tab(page, "Descargar")
    for video_id in VIDEO_IDS:
        page.fill(".dl-search input", f"https://www.youtube.com/watch?v={video_id}")
        page.press(".dl-search input", "Enter")
        link_button = page.locator(".dl-link .btn.primary")
        if link_button.count():
            link_button.click()
        wait_downloads(page, VIDEO_IDS[: VIDEO_IDS.index(video_id) + 1])


def open_playback_settings(page):
    # After a reload the app is already on /settings, where the link does not exist.
    link = page.locator(".icon-btn[aria-label='Ajustes']")
    if link.count():
        link.first.click()
    page.locator("#crossfade-seconds").scroll_into_view_if_needed()


def check_settings(page):
    open_playback_settings(page)
    expect(page.locator("#normalize-volume")).to_be_checked()
    page.locator("#crossfade-seconds").fill("4")
    expect(page.locator("#crossfade-seconds")).to_have_value("4")
    shot(page, "01-ajustes")
    page.reload()
    open_playback_settings(page)
    expect(page.locator("#crossfade-seconds")).to_have_value("4")
    print("ok settings: levelling on by default, the crossfade survives a reload")


def mini_title(page):
    return page.locator(".mini-player .track-title").inner_text()


def play_first(page):
    open_tab(page, "Biblioteca")
    page.locator(".track").first.click()
    page.wait_for_selector(".mini-player .track-title")
    return mini_title(page)


def tail_volumes(page):
    return page.evaluate(
        "() => window.__audios.filter((a) => !a.isConnected).map((a) => [a.volume, a.paused])"
    )


def check_crossfade(page):
    first = play_first(page)
    seen = set()
    for _ in range(40):
        for volume, paused in tail_volumes(page):
            if not paused:
                seen.add(round(volume, 2))
        if mini_title(page) != first:
            break
        page.wait_for_timeout(200)
    page.wait_for_timeout(300)
    assert mini_title(page) != first, "the song did not change"
    elapsed = page.evaluate("() => performance.now()")
    shot(page, "02-fundido")
    # The fade runs after the title changes, so keep sampling the outgoing audio through it.
    for _ in range(23):
        for volume, paused in tail_volumes(page):
            if not paused:
                seen.add(round(volume, 2))
        page.wait_for_timeout(200)
    intermediate = [v for v in seen if 0 < v < max(seen)]
    # advance(true) must bump loadSeq at once: otherwise the tail is cut on its first tick.
    assert len(intermediate) >= 3, f"the tail did not fade gradually: {sorted(seen)}"
    assert mini_title(page) != first
    assert elapsed > 0
    print(f"ok crossfade: next song started before the end, tail faded in {len(seen)} steps")


def check_title_timing(page):
    first = play_first(page)
    started = page.evaluate("() => performance.now()")
    wait_for(page, lambda: mini_title(page) != first, "the next song", timeout_ms=9000)
    took = (page.evaluate("() => performance.now()") - started) / 1000
    assert took < 8, took
    print(f"ok timing: the next song appeared after {took:.1f} s with a 4 s crossfade")


def check_without_crossfade(page):
    open_playback_settings(page)
    page.locator("#crossfade-seconds").fill("0")
    first = play_first(page)
    page.wait_for_timeout(8000)
    assert mini_title(page) == first, "the song changed too early with the crossfade off"
    wait_for(page, lambda: mini_title(page) != first, "the next song", timeout_ms=8000)
    print("ok no crossfade: the change comes when the song ends")


def check_loudness(page):
    entries = page.evaluate(
        """async () => {
          const db = await new Promise((ok, fail) => {
            const r = indexedDB.open('aske');
            r.onsuccess = () => ok(r.result);
            r.onerror = () => fail(r.error);
          });
          return await new Promise((ok, fail) => {
            const r = db.transaction('loudness').objectStore('loudness').getAll();
            r.onsuccess = () => ok(r.result);
            r.onerror = () => fail(r.error);
          });
        }"""
    )
    values = sorted(e["lufs"] for e in entries if e["lufs"] is not None)
    assert len(values) == 2, entries
    assert values[1] - values[0] > 15, values
    print(f"ok loudness: both songs measured, {values[1] - values[0]:.0f} LU apart")


def run(browser, songs):
    net = TwoSongs(*songs)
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
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE + "/")
    set_up_phone_library(page)
    download_songs(page)
    check_settings(page)
    check_crossfade(page)
    check_title_timing(page)
    check_without_crossfade(page)
    check_loudness(page)
    context.close()
    assert not errors, errors


def main():
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        songs = (make_song(folder, "loud.webm", -6), make_song(folder, "quiet.webm", -26))
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--autoplay-policy=no-user-gesture-required"],
        )
        try:
            run(browser, songs)
        finally:
            browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
