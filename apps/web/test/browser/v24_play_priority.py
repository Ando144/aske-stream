"""Download priority and carrying on after another app cuts the music (Android).

A touched suggestion goes before the user's downloads and interrupts the running one, which ends
afterwards; a pause from outside resumes when the other app stops, one asked by the user does not.

Needs the fakenative build (see README.md). `aske:test-suggestion-delay-ms` slows the suggestion
downloads, and `window.__endInterruption()` says that the other app has stopped sounding.
SHOTS overrides the screenshot folder.
"""

import os

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import jobs, open_tab, search, wait_for
from v18_similar import DELAY_KEY, INIT_SCRIPT, calls, close_player, close_suggestions, current_id
from v18_similar import downloaded_suggestions, far_pending, msg, next_song, open_queue, pending_suggestions
from v18_similar import play_library, set_up_library, stored_suggestions
from v18_similar import tap_queue_suggestion, turn_on, video_of
from v22_mixes import has_audio

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots24")
SLOW_MS = "8000"  # long enough to touch another song while one is downloading

# Keeps every audio element that has played, to pause it from outside like another app would.
AUDIO_SCRIPT = """
localStorage.setItem('aske:taste-consent-v1', JSON.stringify('off'));
window.__audios = [];
const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  if (!window.__audios.includes(this)) window.__audios.push(this);
  return play.call(this);
};
"""


def shot(page, name):
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=".toasts { display: none !important; }")


def unfinished_user_jobs(page):
    return [j for j in jobs(page) if j["status"] != "done"]


def start_big_download(page):
    """150 songs of the user's own, still downloading during the whole check."""
    open_tab(page, "Descargar")
    page.locator(".dl-kinds button", has_text="Playlists").click()
    search(page, "big")
    page.locator(".dl-result", has_text="Big playlist").locator("button").click()
    name = msg("dl.downloadAll").replace("{count}", "150")
    page.get_by_role("button", name=name).click()
    wait_for(page, lambda: len(unfinished_user_jobs(page)) > 100, "the user downloads")


def skip_until_one_is_close(page):
    """A suggestion comes after two or three own songs: skips until one is about to play."""
    for _ in range(3):
        if close_suggestions(page):
            break
        next_song(page)
    close = close_suggestions(page)
    assert close and video_of(far_pending(page)) not in close, pending_suggestions(page)


def check_priority(page):
    play_library(page)
    start_big_download(page)
    page.evaluate("([k, v]) => localStorage.setItem(k, v)", [DELAY_KEY, SLOW_MS])
    open_queue(page)
    turn_on(page)
    wait_for(page, lambda: pending_suggestions(page), "suggestions")
    skip_until_one_is_close(page)
    wait_for(page, lambda: downloaded_suggestions(page), "a suggestion downloading", 5000)
    running = [c.split(" ", 1)[1] for c in calls(page) if c.startswith("download rel")][-1]
    target = far_pending(page)
    video = video_of(target)
    assert video not in downloaded_suggestions(page), "the far suggestion was already downloading"
    assert unfinished_user_jobs(page), "the user's downloads ended too soon"
    start = len(calls(page))
    tap_queue_suggestion(page, target)

    def downloads():
        return [c.split(" ", 1)[1] for c in calls(page)[start:] if c.startswith("download ")]

    wait_for(page, lambda: len(downloads()) >= 2, "the touched song and the interrupted one", 30000)
    log = calls(page)[start:]
    assert f"priority {video} 3" in log and f"preempt {running}" in log, log
    assert downloads()[:2] == [video, running], f"touched first, then the interrupted one: {downloads()}"
    expect(page.locator(".np-controls button[aria-label='%s']" % msg("common.pause"))).to_be_visible(
        timeout=15000
    )
    assert current_id(page) == target, "the touched song is not the one playing"
    interrupted = f"sg-{running}"
    assert interrupted in stored_suggestions(page)
    wait_for(page, lambda: has_audio(page, [interrupted]), "the interrupted download", 30000)
    assert unfinished_user_jobs(page), "the suggestions did not go before the user's downloads"
    shot(page, "01-primero-la-tocada")
    page.evaluate("(k) => localStorage.removeItem(k)", DELAY_KEY)
    print(f"ok priority: the touched song interrupts {running}, which ends afterwards")
    close_player(page)


def sounding(page):
    return page.evaluate("() => window.__audios.some((a) => !a.paused)")


def cut_from_outside(page):
    page.evaluate("() => window.__audios.filter((a) => !a.paused).forEach((a) => a.pause())")


def watching(page):
    return page.evaluate("() => !!window.__watchingInterruption")


def mini_button(page, key):
    return page.locator(".mini-player button[aria-label='%s']" % msg(key))


def check_carry_on(page):
    open_tab(page, "Biblioteca")
    page.locator(".track").nth(1).locator(".track-main").click()
    wait_for(page, lambda: sounding(page), "music")
    page.wait_for_timeout(1000)
    song = current_id(page)
    cut_from_outside(page)
    wait_for(page, lambda: watching(page), "the app to watch the other one")
    expect(mini_button(page, "common.play")).to_be_visible()
    page.wait_for_timeout(1000)
    assert not sounding(page), "it resumed while the other app was still sounding"
    page.evaluate("() => window.__endInterruption()")
    wait_for(page, lambda: sounding(page), "the music to carry on")
    expect(mini_button(page, "common.pause")).to_be_visible()
    assert current_id(page) == song
    print("ok carry on: cut from outside, it resumes by itself when the other app stops")


def check_user_pause(page):
    assert sounding(page)
    mini_button(page, "common.pause").click()
    wait_for(page, lambda: not sounding(page), "the pause")
    assert not watching(page), "the user's pause was taken for a cut"
    page.evaluate("() => window.__endInterruption()")
    page.wait_for_timeout(1500)
    assert not sounding(page), "it resumed after the user paused"
    shot(page, "02-pausa-del-usuario")
    print("ok user pause: nothing is watched and it stays paused")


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
    context.add_init_script(INIT_SCRIPT + AUDIO_SCRIPT)
    context.route("**/*", net.handle)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    set_up_library(page)
    check_priority(page)
    check_carry_on(page)
    check_user_pause(page)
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
