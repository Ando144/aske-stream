"""The crossfade between songs, and the handover to the second player that must not be heard.

Needs the fakenative build (see README.md) and ffmpeg. A short song made by this test is served in
place of the fake downloader's song. The handover is sampled every 10 ms: one player with the
outgoing song must always be sounding for real, and the two must be in step when they swap. It is
checked with the second player ready at once and with its file arriving 2 s late.
SHOTS overrides the screenshot folder.
"""

import os
import subprocess
import tempfile

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network, read
from v9_095 import open_tab, set_up_phone_library, wait_downloads, wait_for

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots17")
VIDEO_IDS = ["song0000001", "song0000002"]
SONG_SECONDS = 11
LATE_MS = 2000
MAX_GAP_MS = 60  # noise of measuring from a timer
MAX_APART_MS = 40

# The consent sheet would otherwise open by itself; Audio is wrapped to watch the players and,
# when `window.__lateMs` is set, to make the file of every new player arrive that much later.
INIT_SCRIPT = """
localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));
window.__audios = [];
window.__lateMs = 0;
const NativeAudio = window.Audio;
const media = HTMLMediaElement.prototype;
const nativeSrc = Object.getOwnPropertyDescriptor(media, 'src');

function arriveLate(el, ms) {
  let waiting = null;
  Object.defineProperty(el, 'src', {
    configurable: true,
    get: () => nativeSrc.get.call(el),
    set: (url) => {
      waiting = { play: false, time: 0 };
      const mine = waiting;
      setTimeout(() => {
        if (waiting !== mine) return;
        waiting = null;
        nativeSrc.set.call(el, url);
        if (mine.time) el.currentTime = mine.time;
        if (mine.play) media.play.call(el).catch(() => undefined);
      }, ms);
    },
  });
  const time = Object.getOwnPropertyDescriptor(media, 'currentTime');
  Object.defineProperty(el, 'currentTime', {
    configurable: true,
    get: () => time.get.call(el),
    set: (value) => {
      if (waiting) waiting.time = value;
      else time.set.call(el, value);
    },
  });
  el.play = () => {
    if (!waiting) return media.play.call(el);
    waiting.play = true;
    return Promise.resolve();
  };
  el.removeAttribute = (name) => {
    if (name === 'src') waiting = null;
    Element.prototype.removeAttribute.call(el, name);
  };
}

window.Audio = function (...args) {
  const el = new NativeAudio(...args);
  if (window.__lateMs) arriveLate(el, window.__lateMs);
  window.__audios.push(el);
  return el;
};
window.Audio.prototype = NativeAudio.prototype;
"""

# Samples the players that carry the song now in the main one, until it reaches its end (or
# nothing has sounded for 3 s). A player counts when it is really sounding.
WATCH = """(end) => {
  const AUDIBLE = 0.01;
  const src = window.__audios[0].currentSrc;
  const last = new Map();
  const seen = { gap: 0, apart: 0, together: 0, players: 0, reached: 0 };
  let heard = performance.now();
  window.__watch = new Promise((done) => {
    const timer = setInterval(() => {
      const now = performance.now();
      const carrying = window.__audios.filter((a) => a.currentSrc === src);
      const sounding = carrying.filter((a) => {
        const moved = last.has(a) && a.currentTime > last.get(a);
        last.set(a, a.currentTime);
        return moved && !a.paused && !a.seeking && !a.muted && a.volume > AUDIBLE;
      });
      seen.players = Math.max(seen.players, carrying.length);
      if (sounding.length) {
        seen.gap = Math.max(seen.gap, now - heard);
        heard = now;
        seen.reached = Math.max(seen.reached, ...sounding.map((a) => a.currentTime));
      }
      if (sounding.length > 1) {
        seen.together += 1;
        const [a, b] = sounding;
        seen.apart = Math.max(seen.apart, Math.abs(a.currentTime - b.currentTime) * 1000);
      }
      if (seen.reached < end && now - heard < 3000) return;
      clearInterval(timer);
      if (seen.reached < end) seen.gap = Math.max(seen.gap, now - heard);
      done(seen);
    }, 10);
  });
}"""


def make_song(folder):
    path = os.path.join(folder, "short.webm")
    source = f"sine=frequency=330:duration={SONG_SECONDS}"
    command = ["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", source]
    subprocess.run(command + ["-c:a", "libopus", "-b:a", "32k", path], check=True)
    return read(path)


class ShortSong(Network):
    def __init__(self, song):
        super().__init__()
        self.song = song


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
    # After a reload the app is already on /settings/music, where the link does not exist.
    link = page.locator(".icon-btn[aria-label='Ajustes']")
    if link.count():
        link.first.click()
        page.locator(".settings-row[href='/settings/music']").click()
    page.locator("#crossfade-seconds").scroll_into_view_if_needed()


def check_settings(page):
    open_playback_settings(page)
    expect(page.locator("#normalize-volume")).to_have_count(0)
    page.locator("#crossfade-seconds").fill("4")
    expect(page.locator("#crossfade-seconds")).to_have_value("4")
    shot(page, "01-ajustes")
    page.reload()
    open_playback_settings(page)
    expect(page.locator("#crossfade-seconds")).to_have_value("4")
    print("ok settings: no volume levelling, the crossfade survives a reload")


def mini_title(page):
    return page.locator(".mini-player .track-title").inner_text()


def play_first(page):
    open_tab(page, "Biblioteca")
    page.locator(".track").first.click()
    page.wait_for_selector(".mini-player .track-title")
    return mini_title(page)


def tail_volumes(page):
    return page.evaluate(
        "() => window.__audios.slice(1).filter((a) => a.currentSrc).map((a) => [a.volume, a.paused])"
    )


def check_crossfade(page):
    first = play_first(page)
    seen = set()
    for _ in range(80):
        seen.update(round(v, 2) for v, paused in tail_volumes(page) if not paused)
        if mini_title(page) != first:
            break
        page.wait_for_timeout(100)
    assert mini_title(page) != first, "the song did not change"
    shot(page, "02-fundido")
    # The fade runs after the title changes, so keep sampling the outgoing audio through it.
    for _ in range(20):
        seen.update(round(v, 2) for v, paused in tail_volumes(page) if not paused)
        page.wait_for_timeout(200)
    intermediate = [v for v in seen if 0 < v < max(seen)]
    # advance(true) must bump loadSeq at once: otherwise the tail is cut on its first tick.
    assert len(intermediate) >= 3, f"the tail did not fade gradually: {sorted(seen)}"
    print(f"ok crossfade: next song started before the end, tail faded in {len(seen)} steps")


def watch_handover(page, late_ms):
    """Plays the first song and samples it from before the fade until it ends."""
    page.reload()
    page.wait_for_selector(".tabbar")
    first = play_first(page)
    wait_for(page, lambda: page.evaluate("() => window.__audios[0].currentTime") > 0.5, "music")
    # Before the second player is created; the main one already has its file.
    page.evaluate("(ms) => { window.__lateMs = ms; }", late_ms)
    page.evaluate(WATCH, SONG_SECONDS - 0.5)
    seen = page.evaluate("() => window.__watch")
    page.evaluate("() => { window.__lateMs = 0; }")
    seen["changed"] = mini_title(page) != first
    return seen


def check_handover(page, late_ms):
    """Returns what went wrong, so that both cases and the checks after them always run."""
    seen = watch_handover(page, late_ms)
    label = f"second player {late_ms} ms late" if late_ms else "second player on time"
    print(
        f"  handover, {label}: gap {seen['gap']:.0f} ms, apart {seen['apart']:.0f} ms,"
        f" {seen['together']} samples with both"
    )
    wrong = []
    if not seen["changed"]:
        wrong.append("the song did not change")
    if seen["players"] != 2:
        wrong.append(f"{seen['players']} players carried the song")
    if seen["gap"] > MAX_GAP_MS:
        wrong.append(f"silence of {seen['gap']:.0f} ms")
    if not seen["together"]:
        wrong.append("the two players never sounded together")
    if seen["apart"] > MAX_APART_MS:
        wrong.append(f"the two players were {seen['apart']:.0f} ms apart")
    if not wrong:
        print(f"ok handover, {label}: the outgoing song never stops and both are in step")
    return [f"{label}: {line}" for line in wrong]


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
    players = page.evaluate("() => window.__audios.length")
    page.wait_for_timeout(8000)
    assert mini_title(page) == first, "the song changed too early with the crossfade off"
    assert page.evaluate("() => window.__audios.length") == players, "a second player was created"
    wait_for(page, lambda: mini_title(page) != first, "the next song", timeout_ms=8000)
    print("ok no crossfade: no second player, the change comes when the song ends")


def run(browser, song):
    net = ShortSong(song)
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
    wrong = check_handover(page, 0) + check_handover(page, LATE_MS)
    check_title_timing(page)
    check_without_crossfade(page)
    context.close()
    assert not errors, errors
    assert not wrong, "bad handover:\n" + "\n".join(wrong)


def main():
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        song = make_song(folder)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--autoplay-policy=no-user-gesture-required"],
        )
        try:
            run(browser, song)
        finally:
            browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
