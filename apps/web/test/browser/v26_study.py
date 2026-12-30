"""Study mode on a phone with the fake native plugins (see README.md).

At 360x640, 390x844 and 844x390, light and dark: the time ring, the end of a
session, starting with music already on, the allowed apps and their permissions, the watcher notices, a screen
that does not move and leaving early. Then every study screen in the three
languages, also with large text, looking for cut texts. Playwright's clock runs
the sessions. Reuses the helpers of v9_095.py, so nothing leaves the machine.

Without arguments it checks every size. "v26_study.py 360x640" checks only that
one, so the sizes can run at the same time.
"""

import os
import sys

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, Network
from v9_095 import set_up_phone_library, share, wait_downloads, wait_for

OUT = os.path.join(HERE, "shots", "shots26")
SIZES = [(360, 640), (390, 844), (844, 390)]
SCHEMES = ["light", "dark"]
LANGUAGES = ["es", "en", "eu"]
TEXT_SCALES = [1, 1.3]
SONGS = ["abc123def45", "abc123def46", "abc123def47"]
TITLE = "Modo estudio"
# Records the media elements that play, so the test can listen to them.
INIT_SCRIPT = """
localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));
window.__media = new Set();
window.__volumes = [];
window.__emptied = 0;
const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  if (!window.__media.has(this)) {
    window.__media.add(this);
    this.addEventListener('volumechange', () => window.__volumes.push(this.volume));
    this.addEventListener('emptied', () => { window.__emptied += 1; });
  }
  return play.apply(this, arguments);
};
"""
AUDIO = """() => {
  const all = [...window.__media];
  const a = all.find((m) => !m.paused) || all[0];
  return a ? { paused: a.paused, volume: a.volume, time: a.currentTime, src: a.currentSrc } : null;
}"""
SEED_PLAYLIST = """([id, name, trackIds]) => new Promise((resolve, reject) => {
  const open = indexedDB.open('aske');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction('playlists', 'readwrite');
    tx.objectStore('playlists').put(
      { id, name, description: '', trackIds, createdAt: 1, updatedAt: 1 });
    tx.oncomplete = () => { open.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
})"""
PLAYLIST = "Para repasar"
# Texts that are clipped, spill out of their button or leave the screen.
CUT = """(scope) => {
  // The minutes have a line height of 1: the box of the letters is taller than what is drawn.
  const own = '.time-ring-edit, .study-song-text, .study-allowed-name, .study-choose, .study-playlist, .mini-player';
  const width = document.documentElement.clientWidth;
  const bad = [];
  const clips = (v) => v === 'hidden' || v === 'clip';
  const scrolls = (v) => v === 'auto' || v === 'scroll';
  for (const el of document.querySelector(scope).querySelectorAll('*')) {
    if (el.closest(own) || !el.checkVisibility()) continue;
    for (const node of el.childNodes) {
      if (node.nodeType !== 3 || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        let freeX = true, freeY = true, why = '';
        for (let a = el; a && a !== document.body; a = a.parentElement) {
          const s = getComputedStyle(a), box = a.getBoundingClientRect();
          if (freeX && clips(s.overflowX) && (r.right > box.right + 1 || r.left < box.left - 1))
            why = 'clipped sideways';
          if (freeY && clips(s.overflowY) && (r.bottom > box.bottom + 2 || r.top < box.top - 2))
            why = 'clipped below';
          if (a.tagName === 'BUTTON' && (r.right > box.right + 1 || r.left < box.left - 1
              || r.bottom > box.bottom + 2 || r.top < box.top - 2)) why = 'spills out of button';
          if (scrolls(s.overflowX)) freeX = false;
          if (scrolls(s.overflowY)) freeY = false;
        }
        if (freeX && (r.right > width + 1 || r.left < -1)) why = 'off screen';
        if (why) { bad.push(`${why}: ${el.className || el.tagName}: ${node.textContent}`); break; }
      }
    }
  }
  return bad;
}"""
# Blocks of the focus screen that sit on top of each other.
OVERLAPS = """() => {
  const parts = [...document.querySelector('.study-focus').children]
    .map((e) => [e.className, e.getBoundingClientRect()])
    .filter(([, r]) => r.width && r.height);
  const ring = document.querySelector('.study-ring .time-ring').getBoundingClientRect();
  parts.push(['time-ring', ring]);
  const bad = [];
  parts.forEach(([a, r], i) => parts.slice(i + 1).forEach(([b, q]) => {
    if (a === 'study-ring' || b === 'study-ring') return;
    if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1)
      bad.push(`${a} / ${b}`);
  }));
  return bad;
}"""
# What the Android text size setting does: every font size grows by the same factor.
ENLARGE = """(factor) => {
  const all = [...document.querySelectorAll('body *')].filter((e) => !e.dataset.enlarged);
  const sizes = all.map((e) => parseFloat(getComputedStyle(e).fontSize));
  all.forEach((e, i) => {
    e.style.fontSize = `${sizes[i] * factor}px`;
    e.dataset.enlarged = '1';
  });
}"""


class Look:
    """Screenshots and cut texts of one size and theme."""

    def __init__(self, page, label):
        self.page = page
        self.label = label
        self.cut = []

    def shot(self, name):
        self.page.screenshot(path=os.path.join(OUT, f"{self.label}-{name}.png"))

    def texts(self, scope, name, scale=1):
        if scale != 1:
            self.page.evaluate(ENLARGE, scale)
        self.page.wait_for_timeout(150)
        self.shot(name)
        self.cut += [f"{self.label}-{name}: {line}" for line in self.page.evaluate(CUT, scope)]


def pref(page, key):
    return page.evaluate(f"() => JSON.parse(localStorage.getItem('aske:{key}') || 'null')")


def put_pref(page, key, value):
    page.evaluate(
        "([k, v]) => localStorage.setItem(`aske:${k}`, JSON.stringify(v))", [key, value]
    )


def open_study(page, apps=(), granted=False, stuck=False, language="es"):
    """A fresh page load of the setup screen: the fake plugins start again."""
    put_pref(page, "language", language)
    put_pref(page, "study-allowed-apps", [{"id": f"com.test.{a.lower()}", "label": a} for a in apps])
    put_pref(page, "study-session", None)
    put_pref(page, "study-last", {"minutes": 25, "source": {"kind": "library"}})
    page.evaluate(
        "([g, s]) => { localStorage.setItem('aske:test-guard', g);"
        " localStorage.setItem('aske:test-guard-stuck', s); }",
        ["granted" if granted else "none", "1" if stuck else "0"],
    )
    page.goto(BASE + "/study")
    expect(page.locator(".study-setup")).to_be_visible()
    expect(page.locator(".boot-splash")).to_have_count(0)
    tip = page.locator(".screen-tip button.btn").last
    if tip.count():
        tip.click()


def start(page, minutes):
    page.locator(".study-setup .time-ring-edit").click()
    field = page.locator("[role=dialog] input")
    field.fill(str(minutes))
    field.press("Enter")
    page.locator(".study-start").click()
    expect(page.locator(".study-focus .study-clock")).to_be_visible()
    wait_for(page, lambda: (page.evaluate(AUDIO) or {}).get("paused") is False, "the music")


def run_out(page):
    """Jumps close to the end of a 5 minute session and lets it finish second by second."""
    page.clock.fast_forward("04:48")
    for _ in range(30):
        page.clock.run_for(1000)
    expect(page.locator(".study-done")).to_be_visible()


def check_dial(page, look):
    open_study(page)
    value = page.locator(".study-setup .time-ring-edit")
    for preset in ("15", "25", "45", "60", "90"):
        chip = page.locator(".study-presets .chip", has_text=preset)
        chip.click()
        expect(value).to_have_text(preset)
        expect(chip).to_have_attribute("aria-pressed", "true")
    page.locator(".study-presets .chip", has_text="15").click()
    knob = page.get_by_role("slider", name="Minutos de estudio")
    knob.focus()
    keys = [("ArrowUp", "16"), ("ArrowLeft", "15"), ("PageUp", "20"), ("PageDown", "15")]
    for key, shown in keys + [("Home", "5"), ("End", "240")]:
        page.keyboard.press(key)
        expect(value).to_have_text(shown)
    page.locator(".study-presets .chip", has_text="15").click()
    ring = page.locator(".study-setup .time-ring").bounding_box()
    grip = knob.bounding_box()
    page.mouse.move(grip["x"] + grip["width"] / 2, grip["y"] + grip["height"] / 2)
    page.mouse.down()
    # 15 minutes is at 3 o'clock; drag it to 6 o'clock, half a turn.
    page.mouse.move(ring["x"] + ring["width"] / 2, ring["y"] + ring["height"] - 10, steps=10)
    page.mouse.up()
    expect(value).to_have_text("30")
    value.click()
    field = page.locator("[role=dialog] input")
    field.fill("37")
    field.press("Enter")
    expect(value).to_have_text("37")
    look.shot("01-setup")
    check_setup_fits(page, look)


def check_setup_fits(page, look):
    """At 390x844 everything up to Start shows; on smaller screens it can be scrolled to."""
    button = page.locator(".study-start")
    if look.page.viewport_size["height"] == 844:
        expect(button).to_be_in_viewport(ratio=1)
    # The tab bar lies over the bottom of the screen: the middle is what has to be free.
    button.evaluate("b => b.scrollIntoView({ block: 'center' })")
    free = button.evaluate(
        "b => { const r = b.getBoundingClientRect(); return b.contains("
        "document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }"
    )
    assert free, f"{look.label}: Start is covered"


def check_end_playing(page, look):
    """With the watcher: the music goes down for the chime, comes back and keeps playing."""
    open_study(page, apps=["Calculator"], granted=True)
    start(page, 5)
    page.locator(".study-sound-btn").click()
    page.locator("[role=dialog] input[type=range]").first.fill("80")
    page.keyboard.press("Escape")
    before = page.evaluate(AUDIO)["volume"]
    assert page.evaluate("() => window.__studyGuard.active")
    page.evaluate("() => { window.__volumes.length = 0; }")
    run_out(page)
    after = page.evaluate(AUDIO)
    assert after["paused"] is False, "the music stopped at the end"
    assert abs(after["volume"] - before) < 0.001, (before, after)
    assert min(page.evaluate("() => window.__volumes")) < before / 2, "the music was not lowered"
    assert page.evaluate("() => window.__studyGuard.active") is False
    assert pref(page, "study-session") is None and pref(page, "study-base-volume") is None
    look.shot("02-done")
    expect(page.locator(".study-done .study-song")).to_be_visible()


def check_end_paused(page):
    open_study(page)
    start(page, 5)
    page.locator(".study-song-play").click()
    wait_for(page, lambda: page.evaluate(AUDIO)["paused"], "the pause")
    run_out(page)
    assert page.evaluate(AUDIO)["paused"] is True, "the end started the music"
    page.locator(".study-done .study-big").last.click()
    expect(page.locator(".study-setup")).to_be_visible()


def player_state(page):
    return pref(page, "player-v2")


def chips(page):
    return page.locator("[role=dialog] .study-source-chips .chip")


def pick_playlist(page):
    page.locator(".study-row").first.click()
    page.locator("[role=dialog] .study-playlist", has_text=PLAYLIST).click()
    expect(page.locator("[role=dialog]")).to_contain_text("Empezará cuando acaben la canción")
    page.keyboard.press("Escape")


def go_to_study(page):
    """Inside the app, so that the music goes on."""
    page.evaluate("() => history.pushState({}, '', '/study')")
    expect(page.locator(".study-setup")).to_be_visible()


def play_with_queue(page):
    """Plays the first song of the library and puts the second one in the queue."""
    forget_music(page)
    page.goto(BASE + "/")
    page.locator(".track").first.locator(".track-main").click()
    wait_for(page, lambda: (page.evaluate(AUDIO) or {}).get("paused") is False, "the music")
    page.locator(".track").nth(1).get_by_role("button", name="Más opciones").click()
    page.get_by_role("button", name="Añadir a la cola").click()
    wait_for(page, lambda: len(player_state(page)["queue"]) == 1, "the queued song")
    wait_for(page, lambda: page.evaluate(AUDIO)["time"] > 2, "two seconds of music")


def begin(page):
    """Presses Start and returns what was on just before."""
    before = page.evaluate(AUDIO), player_state(page)
    page.evaluate("() => { window.__emptied = 0; }")
    page.locator(".study-start").click()
    expect(page.locator(".study-focus .study-clock")).to_be_visible()
    wait_for(page, lambda: (page.evaluate(AUDIO) or {}).get("paused") is False, "the music")
    page.wait_for_timeout(1000)
    return before


def assert_same_song(page, before):
    """The same song carries on from where it was, without loading the audio again."""
    audio, state = before
    now = page.evaluate(AUDIO)
    assert player_state(page)["currentId"] == state["currentId"], "another song"
    assert now["src"] == audio["src"], "another source"
    assert page.evaluate("() => window.__emptied") == 0, "the audio was loaded again"
    assert audio["time"] <= now["time"] < audio["time"] + 8, (audio["time"], now["time"])


def assert_chained(page, before, playlist):
    state, old = player_state(page), before[1]
    assert state["queue"] == old["queue"], "the queue changed"
    assert state["index"] == 0 and state["context"][0] == old["currentId"], state["context"]
    rest = state["context"][1:]
    assert sorted(rest) == sorted(i for i in playlist if i != old["currentId"]), rest


def forget_music(page):
    """No song loaded and no session running on the next load."""
    # Out of the app first: while it runs, it writes the player state again.
    page.goto(BASE + "/test-media/thumb.jpg")
    put_pref(page, "player-v2", None)
    put_pref(page, "study-session", None)


def check_nothing_loaded(page):
    forget_music(page)
    open_study(page)
    page.locator(".study-row").first.click()
    expect(chips(page)).to_have_count(2)
    expect(chips(page).first).to_have_attribute("aria-pressed", "true")
    expect(page.locator("[role=dialog]")).not_to_contain_text("Empezará cuando acaben")
    page.keyboard.press("Escape")


def make_playlist(page):
    """The playing song and the one that is neither playing nor queued."""
    state = player_state(page)
    other = [i for i in state["context"] if i not in [state["currentId"], *state["queue"]]]
    ids = [state["currentId"], other[0]]
    page.evaluate(SEED_PLAYLIST, ["p-study", PLAYLIST, ids])
    return ids


def check_keep_playing(page, look):
    play_with_queue(page)
    go_to_study(page)
    expect(page.locator(".study-row").first).to_contain_text("Seguir con lo que suena")
    expect(page.locator(".study-row").first.locator("img, svg").first).to_be_visible()
    look.shot("01b-setup-keep")
    before = begin(page)
    assert_same_song(page, before)
    state = player_state(page)
    assert (state["queue"], state["context"]) == (before[1]["queue"], before[1]["context"])
    page.locator(".study-sound-btn").click()
    expect(chips(page)).to_have_count(3)
    expect(chips(page).first).to_have_attribute("aria-pressed", "true")
    # Changing to other music in the middle of the session does not cut the song either.
    on = page.evaluate(AUDIO), player_state(page)
    chips(page).nth(1).click()
    page.wait_for_timeout(800)
    assert_same_song(page, on)
    assert player_state(page)["queue"] == on[1]["queue"]
    page.keyboard.press("Escape")


def resume_in_app(page, seconds):
    """Play on the mini player of the paused song that a reload brought back."""
    page.evaluate("() => history.pushState({}, '', '/')")
    page.locator(".mini-player button[aria-label='Reproducir']").click()
    wait_for(page, lambda: (page.evaluate(AUDIO) or {}).get("paused") is False, "the music")
    wait_for(page, lambda: page.evaluate(AUDIO)["time"] > seconds, f"{seconds} s of music")


def queued_and_seeded(page):
    """A song playing with a queue behind it and a playlist. The reload shows the playlist."""
    play_with_queue(page)
    playlist = make_playlist(page)
    open_study(page)
    return playlist


def check_chain_playing(page):
    playlist = queued_and_seeded(page)
    resume_in_app(page, 2)
    go_to_study(page)
    pick_playlist(page)
    before = begin(page)
    assert_same_song(page, before)
    assert_chained(page, before, playlist)


def check_chain_paused(page):
    """Paused inside the app: the song goes on where it was and the playlist comes after."""
    playlist = queued_and_seeded(page)
    resume_in_app(page, 3)
    page.locator(".mini-player button[aria-label='Pausar']").click()
    wait_for(page, lambda: page.evaluate(AUDIO)["paused"], "the pause")
    go_to_study(page)
    pick_playlist(page)
    before = begin(page)
    assert before[0]["paused"] is True
    assert_same_song(page, before)
    assert_chained(page, before, playlist)


def check_chain_restored(page):
    """Paused since the app was opened: it resumes at the saved position."""
    playlist = queued_and_seeded(page)
    pick_playlist(page)
    saved = player_state(page)
    assert saved["position"] > 1, saved["position"]
    before = begin(page)
    now = page.evaluate(AUDIO)
    assert player_state(page)["currentId"] == saved["currentId"], "another song"
    assert saved["position"] - 0.5 <= now["time"] < saved["position"] + 8, (saved["position"], now)
    assert_chained(page, (before[0], saved), playlist)


def check_music(page, look):
    check_nothing_loaded(page)
    check_keep_playing(page, look)
    check_chain_playing(page)
    check_chain_paused(page)
    check_chain_restored(page)
    print(f"ok {look.label}: the song goes on; a playlist comes after it and after the queue")


def choose_apps(page, look):
    page.locator(".study-row").nth(2).click()
    sheet = page.get_by_role("dialog", name="Apps permitidas")
    expect(sheet.locator(".study-choose")).to_have_count(6)
    search = sheet.locator("input[type=search]")
    search.fill("CÁLCU")
    expect(sheet.locator(".study-choose")).to_have_count(1)
    sheet.locator(".study-choose").click()
    search.fill("zzz")
    expect(sheet).to_contain_text("No hay ninguna app con ese nombre.")
    search.fill("")
    sheet.locator(".study-choose", has_text="Maps").click()
    look.shot("03-apps")
    sheet.get_by_role("button", name="Hecho").click()


def come_back(page):
    page.evaluate("() => document.dispatchEvent(new Event('visibilitychange'))")


def check_apps(page, look):
    open_study(page, stuck=True)
    choose_apps(page, look)
    sheet = page.get_by_role("dialog", name="Faltan permisos")
    expect(sheet.locator(".study-perm")).to_have_count(2)
    steps = sheet.locator(".study-blocked ol li")
    expect(steps.first).to_be_hidden()
    sheet.get_by_role("button", name="Dar permiso").first.click()
    come_back(page)
    expect(steps).to_have_count(4)
    expect(steps.last).to_be_visible()
    look.shot("04-blocked")
    page.evaluate("() => localStorage.setItem('aske:test-guard-stuck', '0')")
    sheet.get_by_role("button", name="Dar permiso").first.click()
    expect(sheet.locator(".study-perm-given")).to_have_count(1)
    sheet.get_by_role("button", name="Dar permiso").click()
    ready = page.get_by_role("dialog", name="Todo listo")
    look.shot("05-ready")
    ready.get_by_role("button", name="Empezar").click()
    expect(page.locator(".study-allowed-app")).to_have_count(2)
    assert page.evaluate("() => window.__studyGuard.active")
    page.get_by_role("button", name="Abrir Maps").click()
    assert page.evaluate("() => window.__studyGuard.opened") == ["com.test.maps"]


def ring_box(page):
    return page.locator(".study-ring .time-ring").bounding_box()


def assert_still(page, look, box):
    now = ring_box(page)
    assert all(abs(now[k] - box[k]) < 0.5 for k in box), f"{look.label}: ring moved {box} {now}"
    sizes = page.evaluate(
        "() => [document.querySelector('.study-focus'), document.documentElement]"
        ".map((e) => [e.scrollWidth, e.clientWidth])"
    )
    assert all(scroll <= client for scroll, client in sizes), f"{look.label}: {sizes}"


def check_watcher(page, look):
    """Goes on from the session that check_apps started."""
    expect(page.locator(".study-notice .banner")).to_have_count(0)
    page.wait_for_timeout(300)
    box = ring_box(page)
    assert_still(page, look, box)
    action = page.locator(".study-focus").evaluate("e => getComputedStyle(e).touchAction")
    assert action == "pan-y", action
    look.shot("06-focus")
    page.evaluate("() => window.__studyGuard.returned('Instagram')")
    expect(page.locator(".toast", has_text="Instagram no está en tu lista")).to_be_visible()
    assert_still(page, look, box)
    page.evaluate("() => window.__studyGuard.stopped('permission')")
    notice = page.locator(".study-notice .banner")
    expect(notice).to_contain_text("Las apps ya no se vigilan.")
    assert_still(page, look, box)
    look.shot("07-watcher-off")
    notice.get_by_role("button", name="Arreglar").click()
    page.get_by_role("dialog").get_by_role("button", name="Fijar la pantalla").click()
    expect(notice).to_have_count(0)
    page.clock.run_for(10000)
    expect(notice).to_have_count(0)
    assert pref(page, "study-session")["lock"] == "pin"
    expect(page.locator(".study-allowed")).to_have_count(0)


def check_hold(page):
    open_study(page, apps=["Notes"], granted=True)
    start(page, 60)
    button = page.locator(".study-hold-btn")
    button.hover()
    page.mouse.down()
    page.clock.run_for(5000)
    page.mouse.up()
    expect(button).to_contain_text("Has soltado muy pronto")
    button.hover()
    page.mouse.down()
    page.clock.run_for(31000)
    expect(page.locator(".study-setup")).to_be_visible()
    page.mouse.up()
    assert page.evaluate("() => window.__studyGuard.active") is False
    assert pref(page, "study-session") is None


def look_setup(page, look, lang, scale):
    open_study(page, language=lang)
    look.texts(".study-setup", f"{lang}-x{scale}-setup", scale)
    for index, name in enumerate(("music", "ambient")):
        page.locator(".study-row").nth(index).click()
        look.texts("[role=dialog]", f"{lang}-x{scale}-{name}", scale)
        page.keyboard.press("Escape")
    # Other music with a song loaded: the sheet and the row say when it will start.
    page.locator(".study-row").first.click()
    chips(page).nth(1).click()
    look.texts("[role=dialog]", f"{lang}-x{scale}-music-after", scale)
    page.keyboard.press("Escape")
    look.texts(".study-setup", f"{lang}-x{scale}-setup-other", scale)
    page.locator(".study-row").nth(2).click()
    expect(page.locator(".study-choose")).to_have_count(6)
    page.locator(".study-choose").first.click()
    look.texts("[role=dialog]", f"{lang}-x{scale}-apps", scale)
    page.keyboard.press("Escape")
    expect(page.locator(".study-perm")).to_have_count(2)
    page.locator(".study-blocked summary").click()
    look.texts("[role=dialog]", f"{lang}-x{scale}-permissions", scale)
    page.keyboard.press("Escape")
    look.texts(".study-setup", f"{lang}-x{scale}-setup-apps", scale)


def look_focus(page, look, lang, scale):
    """A calm session (too few songs: the fallback notice), then the watcher warning."""
    open_study(page, apps=["Calculator", "Maps"], granted=True, language=lang)
    page.locator(".study-row").first.click()
    chips(page).last.click()
    page.keyboard.press("Escape")
    start(page, 240)
    expect(page.locator(".study-notice .banner")).to_have_count(1)
    look.texts(".study-focus", f"{lang}-x{scale}-fell-back", scale)
    box = ring_box(page)
    page.evaluate("() => window.__studyGuard.stopped('permission')")
    expect(page.locator(".study-notice button")).to_be_visible()
    look.texts(".study-focus", f"{lang}-x{scale}-warning", scale)
    assert_still(page, look, box)
    overlaps = page.evaluate(OVERLAPS)
    look.cut += [f"{look.label}-{lang}-x{scale}-focus overlap: {o}" for o in overlaps]
    page.locator(".study-notice button").click()
    look.texts("[role=dialog]", f"{lang}-x{scale}-fix", scale)
    page.keyboard.press("Escape")
    page.locator(".study-sound-btn").click()
    look.texts("[role=dialog]", f"{lang}-x{scale}-sound", scale)
    page.keyboard.press("Escape")
    page.clock.fast_forward("04:00:30")
    page.clock.run_for(3000)
    expect(page.locator(".study-done")).to_be_visible()
    look.texts(".study-done", f"{lang}-x{scale}-done", scale)


def prepare(page):
    page.clock.install()
    page.goto(BASE + "/")
    page.wait_for_selector(".welcome-card")
    set_up_phone_library(page)
    for video in SONGS:
        share(page, f"https://youtu.be/{video}")
        sheet = page.locator(".share-in")
        expect(sheet).to_contain_text(f"Shared song {video}")
        sheet.get_by_role("button", name="Descargar").click()
        expect(sheet).to_have_count(0)
    wait_downloads(page, SONGS)


def check_size(page, size, scheme):
    width, height = size
    page.set_viewport_size({"width": width, "height": height})
    page.emulate_media(color_scheme=scheme)
    look = Look(page, f"{width}x{height}-{scheme}")
    check_dial(page, look)
    check_end_playing(page, look)
    check_end_paused(page)
    check_music(page, look)
    check_apps(page, look)
    check_watcher(page, look)
    check_hold(page)
    print(f"ok {look.label}: ring, end of session, apps, watcher, still screen and hold")
    # The colours do not change the layout: languages and text sizes once per size.
    if scheme == "dark":
        for language in LANGUAGES:
            for scale in TEXT_SCALES:
                look_setup(page, look, language, scale)
                look_focus(page, look, language, scale)
        print(f"ok {look.label}: looked at es, en and eu, with normal and large text")
    return look.cut


def run(browser, sizes):
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        has_touch=True,
        is_mobile=True,
        locale="es-ES",
        service_workers="block",
    )
    context.add_init_script(INIT_SCRIPT)
    context.route("**/*", Network().handle)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    prepare(page)
    cut = []
    for size in sizes:
        for scheme in SCHEMES:
            cut += check_size(page, size, scheme)
    context.close()
    assert not errors, errors
    assert not cut, "cut or overlapping:\n" + "\n".join(cut)


def main():
    wanted = sys.argv[1:]
    sizes = [s for s in SIZES if not wanted or f"{s[0]}x{s[1]}" in wanted]
    assert len(sizes) == (len(wanted) or len(SIZES)), f"unknown size: {wanted}"
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
        )
        try:
            run(browser, sizes)
        finally:
            browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
