"""v0.21: closing the session of one device (phase 17), with two browsers.

A is connected to Cloudflare and manages the devices. B starts on "this device" with one song, moves
to Cloudflare with a `v1` token (as older servers issued them) and saves a song offline. It checks
that only a confirmed closed session deletes B's Cloudflare copy, that the song of "this device"
stays as it was, the panel at phone width and what an old server looks like.
Needs the normal build and `wrangler dev` with the access key of `.dev.vars.example` (or ACCESS_KEY).
It closes every session of that local server. Texts are read by key from the Spanish files.
SHOTS overrides the screenshot folder. Env vars: BASE, CHROME_PATH, ACCESS_KEY.
"""

import base64
import hashlib
import hmac
import json
import os
import re
import subprocess
import tempfile
import time
import uuid

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, song_bytes

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots21")
I18N = os.path.join(HERE, "..", "..", "src", "i18n")
KEY = os.environ.get("ACCESS_KEY") or "local-dev-access-key-change-me-0123456789"
BEARER = {"authorization": f"Bearer {KEY}"}
INIT_SCRIPT = """localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));"""
NEW_NAME = "Móvil de Ane"
LONG_NAME = "W" * 60  # the widest letter and nowhere to break
ANDROID_UA = (
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/126.0.0.0 Mobile Safari/537.36"
)
WINDOWS_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/126.0.0.0 Safari/537.36"
)

# What B keeps on the device: offline audio, covers, the saved libraries and its own songs.
STATE_JS = """async () => {
  const names = async (name) =>
    (await (await caches.open(name)).keys()).map((r) => r.url.split('/').pop());
  const db = await new Promise((done, fail) => {
    const open = indexedDB.open('aske');
    open.onsuccess = () => done(open.result);
    open.onerror = () => fail(open.error);
  });
  const read = (store, call) => new Promise((done, fail) => {
    const request = call(db.transaction(store).objectStore(store));
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
  const tracks = await read('tracks', (s) => s.getAll());
  const library = await read('kv', (s) => s.get('library:cloudflare'));
  db.close();
  const files = {};
  const root = await navigator.storage.getDirectory();
  const audio = await root.getDirectoryHandle('audio', { create: true });
  for (const track of tracks) {
    const file = await (await audio.getFileHandle(track.id)).getFile();
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    files[track.id] = Array.from(new Uint8Array(digest)).join(',');
  }
  return {
    audio: await names('aske-audio-v1'),
    covers: await names('aske-covers'),
    library: !!library,
    tracks: tracks.map((t) => t.id),
    files,
  };
}"""


def load_messages():
    messages = {}
    pattern = r"^\s*'([\w.]+)':\s*\n?\s*'((?:[^'\\]|\\.)*)',?$"
    for file in sorted(os.listdir(I18N)):
        text = open(os.path.join(I18N, file), encoding="utf-8").read()
        if file != "es.ts":
            parts = re.split(r"^export const (\w+)", text, flags=re.M)
            text = "".join(body for name, body in zip(parts[1::2], parts[2::2]) if name.endswith("Es"))
        for match in re.finditer(pattern, text, re.M):
            messages[match.group(1)] = match.group(2).replace("\\'", "'")
    return messages


MESSAGES = load_messages()


def msg(key, **values):
    text = MESSAGES[key]
    for name, value in values.items():
        text = text.replace("{" + name + "}", value)
    return text


def shot(page, name, *, toasts=False):
    page.wait_for_timeout(300)
    style = None if toasts else ".toasts { display: none !important; }"
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=style)


def legacy_token():
    """A device token as older servers issued them: only the date, signed with the key."""
    payload = f"v1.{int(time.time() * 1000)}"
    signature = hmac.new(KEY.encode(), payload.encode(), hashlib.sha256).digest()
    return f"{payload}.{base64.urlsafe_b64encode(signature).decode().rstrip('=')}"


def device_song():
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "device.webm")
        command = ["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=550:duration=5"]
        subprocess.run(command + ["-c:a", "libopus", "-b:a", "32k", path], check=True, timeout=30)
        with open(path, "rb") as f:
            return f.read()


def upload_song(api, run):
    meta = {
        "title": f"Canción en la nube {run}",
        "artist": "Sessions test",
        "album": "v21",
        "durationMs": 60_000,
        "bitrateKbps": 32,
        "source": "youtube",
        "sourceRef": f"v21-{run}",
    }
    with open(os.path.join(HERE, "media", "thumb.jpg"), "rb") as f:
        cover = f.read()
    form = {
        "meta": json.dumps(meta),
        "audio": {"name": "a.webm", "mimeType": "audio/webm", "buffer": song_bytes()},
        "cover": {"name": "c.jpg", "mimeType": "image/jpeg", "buffer": cover},
    }
    res = api.post(f"{BASE}/api/ingest/tracks", headers=BEARER, multipart=form)
    assert res.status == 201, (res.status, res.text())
    body = res.json()
    return (body.get("track") or body)["id"], meta["title"]


def new_device(browser, errors, user_agent):
    context = browser.new_context(
        viewport=PHONE,
        device_scale_factor=2,
        has_touch=True,
        is_mobile=True,
        locale="es-ES",
        user_agent=user_agent,
        service_workers="block",
    )
    context.set_default_timeout(10_000)
    context.add_init_script(INIT_SCRIPT)
    context.route("**/hub/v1/**", lambda r: r.abort())
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    return context, page


def button(page, name, **kwargs):
    return page.get_by_role("button", name=name, exact=True, **kwargs)


def choose_storage(page, index):
    page.locator(".setup-option").nth(index).locator("button.btn").click()


def first_screen(page):
    page.goto(BASE + "/")
    button(page, "Saltar").click()
    page.wait_for_selector(".setup-option")


def change_storage(page, index):
    page.goto(BASE + "/settings/library")
    button(page, msg("settings.storageChange")).click()
    choose_storage(page, index)


def connect_with_key(page):
    first_screen(page)
    choose_storage(page, 2)
    page.locator(".pair-other summary").click()
    page.fill("#key", KEY)
    page.locator(".pair-other button[type=submit]").click()
    page.wait_for_selector(".page-header")


def state(page):
    return page.evaluate(STATE_JS)


def wait_saved(page, track_id):
    """Waits until the automatic offline copy has the song, and adds a Cloudflare cover to it."""
    for _ in range(60):
        now = state(page)
        if track_id in now["audio"] and now["library"]:
            break
        page.wait_for_timeout(250)
    assert track_id in now["audio"] and now["library"], now
    # The service worker is blocked here, so put a cover where it would have put it.
    page.evaluate("async () => (await caches.open('aske-covers')).put('/seed', new Response('x'))")


def assert_wiped(page, track_id):
    for _ in range(40):
        now = state(page)
        if track_id not in now["audio"] and not now["library"] and not now["covers"]:
            return now
        page.wait_for_timeout(250)
    raise AssertionError(f"the Cloudflare copy is still there: {now}")


def assert_kept(page, track_id):
    now = state(page)
    assert track_id in now["audio"] and now["library"] and now["covers"], now


def expect_closed_notice(page):
    expect(page.locator(".pair-card")).to_contain_text(msg("sessionClosed.title"))
    expect(page.locator(".pair-card")).to_contain_text(msg("sessionClosed.wiped"))


# --- A: the Settings panel ---


def panel_of(page):
    return page.locator(".panel", has_text=msg("sessions.intro"))


def open_panel(page):
    page.goto(BASE + "/settings/library")
    panel = panel_of(page)
    expect(panel.locator("li").first).to_be_visible()
    panel.scroll_into_view_if_needed()
    return panel


def row(panel, name):
    return panel.locator("li", has_text=name)


def action(page, key, name):
    return button(page, f"{msg(key)}: {name}")


def rename(page, old, new):
    action(page, "sessions.rename", old).click()
    page.locator(".dialog input").fill(new)
    button(page, msg("sessions.renameSave")).click()
    expect(page.locator(".toast", has_text=msg("sessions.renamed")).last).to_be_visible()


def assert_fits(page, box):
    """Nothing inside `box` sticks out of it or of the screen."""
    overflow = box.evaluate(
        """(box) => {
            const rect = box.getBoundingClientRect();
            const edge = Math.min(rect.right, window.innerWidth) + 0.5;
            const wide = [...box.querySelectorAll('*')]
                .filter((el) => el.getBoundingClientRect().right > edge);
            const out = rect.left < 0 || rect.right > window.innerWidth;
            if (out || box.scrollWidth > box.clientWidth) wide.push(box);
            return wide.map((el) => el.outerHTML.slice(0, 80));
        }"""
    )
    assert not overflow, overflow
    assert page.evaluate("document.querySelector('.main').scrollWidth <= window.innerWidth")

def check_legacy_listed_and_renamed(a, b_name):
    panel = open_panel(a)
    expect(panel.locator("li")).to_have_count(2)
    expect(panel.locator("li").first).to_contain_text(msg("sessions.current"))
    expect(row(panel, b_name)).to_contain_text(msg("sessions.usedRecently"))
    expect(action(a, "sessions.close", b_name)).to_be_visible()
    expect(panel.locator("li").first.locator(".btn.danger")).to_have_count(0)
    shot(a, "01-panel-two-devices")

    rename(a, b_name, LONG_NAME)
    expect(row(panel, LONG_NAME)).to_be_visible()
    for key in ("sessions.rename", "sessions.close"):
        expect(action(a, key, LONG_NAME)).to_be_visible()
    assert_fits(a, panel)
    shot(a, "02-panel-long-name")
    action(a, "sessions.close", LONG_NAME).click()
    shot(a, "03-confirm-long-name")
    assert_fits(a, a.locator(".dialog"))
    button(a, msg("common.cancel")).click()
    expect(row(panel, LONG_NAME)).to_be_visible()

    rename(a, LONG_NAME, NEW_NAME)
    a.reload()
    expect(row(panel_of(a), NEW_NAME)).to_be_visible()
    print("ok panel: v1 device listed, 60 characters fit at 390 px, rename stays after a reload")


def check_panel_states(a):
    held = []
    a.route("**/api/auth/sessions", held.append)
    a.goto(BASE + "/settings/library")
    panel = panel_of(a)
    expect(panel).to_contain_text(msg("common.loading"))
    panel.scroll_into_view_if_needed()
    shot(a, "04-panel-loading")
    held[0].abort()
    a.unroute("**/api/auth/sessions")
    expect(panel).to_contain_text(msg("sessions.loadFailed"))
    shot(a, "05-panel-failed")

    body = {"error": "sessions_unavailable", "message": "Sessions cannot be checked right now"}
    a.route("**/api/auth/sessions", lambda r: r.fulfill(status=503, json=body))
    button(a, msg("sessions.retry")).click()
    expect(panel).to_contain_text(msg("sessions.serverNotReady"))
    shot(a, "06-panel-server-not-ready")
    a.unroute("**/api/auth/sessions")
    button(a, msg("sessions.retry")).click()
    expect(row(panel, NEW_NAME)).to_be_visible()
    print("ok panel: loading, no connection, server not ready and retry")


# --- B: nothing but a confirmed closed session deletes ---


def check_nothing_deleted(b, track_id):
    failures = {
        "503": lambda r: r.fulfill(status=503, json={"error": "sessions_unavailable"}),
        "401": lambda r: r.fulfill(status=401, json={"error": "unauthorized"}),
        "network": lambda r: r.abort(),
        # Told once that it is closed, but the confirmation does not agree.
        "unconfirmed": lambda r: (
            r.fulfill(json={"paired": True})
            if r.request.url.endswith("/api/auth/status")
            else r.fulfill(status=401, json={"error": "session_revoked"})
        ),
    }
    for name, handler in failures.items():
        b.route("**/api/**", handler)
        b.goto(BASE + "/")
        b.wait_for_selector(".pair-card" if name == "401" else ".page-header")
        b.wait_for_timeout(700)
        assert_kept(b, track_id)
        expect(b.get_by_text(msg("sessionClosed.title"))).to_have_count(0)
        b.unroute("**/api/**")
        print(f"ok B keeps the copy: {name}")
    b.goto(BASE + "/")
    b.wait_for_selector(".page-header")


def close_from_a(a, name):
    panel = open_panel(a)
    action(a, "sessions.close", name).click()
    expect(a.locator(".dialog")).to_contain_text(msg("sessions.closeConfirm", name=name))
    a.locator(".dialog").get_by_role("button", name=msg("sessions.close"), exact=True).click()
    toast = a.locator(".toast", has_text=msg("sessions.closed", name=name))
    expect(toast).to_be_visible()
    assert_fits(a, toast)
    shot(a, "11-toast-long-name", toasts=True)
    expect(row(panel, name)).to_have_count(0)


def check_close_while_offline(a, b_context, b, track, device_files):
    track_id, title = track
    b.goto(BASE + "/")
    expect(b.locator(".track", has_text=title)).to_be_visible()
    b_context.set_offline(True)
    open_panel(a)
    rename(a, NEW_NAME, LONG_NAME)
    close_from_a(a, LONG_NAME)
    b.wait_for_timeout(700)
    assert_kept(b, track_id)
    b.locator(".track", has_text=title).locator(".track-main").click()
    expect(b.locator(".mini-player")).to_be_visible()
    print("ok B offline: the copy is still there and plays")

    b_context.set_offline(False)
    expect_closed_notice(b)
    now = assert_wiped(b, track_id)
    assert now["files"] == device_files, (now, device_files)
    assert now["tracks"] == list(device_files), now
    shot(b, "07-pair-session-closed")
    print("ok B online: notice, Cloudflare copy deleted, the song of this device is intact")


def pair_with_code(a, b):
    res = a.request.post(f"{BASE}/api/auth/pairing-codes")
    assert res.status == 201, res.status
    b.fill("#code", res.json()["code"])
    button(b, msg("pairing.connect")).click()
    b.wait_for_selector(".page-header")


def close_others_from_a(a):
    panel = open_panel(a)
    button(a, msg("sessions.closeOthers")).click()
    expect(a.locator(".dialog")).to_contain_text(msg("sessions.closeOthersConfirm"))
    a.locator(".dialog").get_by_role("button", name=msg("sessions.closeOthers"), exact=True).click()
    expect(a.locator(".toast", has_text=msg("sessions.closedOthers"))).to_be_visible()
    expect(panel.locator("li")).to_have_count(1)
    expect(panel).to_contain_text(msg("sessions.onlyThis"))
    shot(a, "08-panel-only-this")
    a.reload()
    expect(panel_of(a).locator("li")).to_contain_text(msg("sessions.current"))


def check_close_others(a, b, track_id, device_files):
    pair_with_code(a, b)
    expect(b.get_by_text(msg("sessionClosed.title"))).to_have_count(0)
    wait_saved(b, track_id)
    close_others_from_a(a)
    b.reload()
    expect_closed_notice(b)
    assert assert_wiped(b, track_id)["files"] == device_files
    print("ok close others: A stays in, B (paired again by code) is out and wiped on start")


def check_toast_on_this_device(a, b, track_id, device_files):
    pair_with_code(a, b)
    wait_saved(b, track_id)
    change_storage(b, 0)
    b.goto(BASE + "/")
    b.wait_for_selector(".track")
    assert_kept(b, track_id)
    close_others_from_a(a)
    change_storage(b, 2)
    expect(b.locator(".toast", has_text=msg("sessionClosed.toast"))).to_be_visible()
    shot(b, "09-toast", toasts=True)
    assert assert_wiped(b, track_id)["files"] == device_files
    expect(b.get_by_text(msg("sessionClosed.title"))).to_have_count(0)
    b.goto(BASE + "/")
    b.wait_for_selector(".track")
    print("ok toast: closed while B used this device, copy deleted and this device kept")


def check_old_server(a, title):
    body = {"error": "not_found", "message": "Unknown endpoint"}
    a.route("**/api/auth/sessions", lambda r: r.fulfill(status=404, json=body))
    a.goto(BASE + "/settings/library")
    panel = panel_of(a)
    expect(panel).to_contain_text(msg("sessions.outdated"))
    expect(panel.locator(".help-link")).to_have_count(1)
    expect(panel.locator("li")).to_have_count(0)
    panel.scroll_into_view_if_needed()
    shot(a, "10-panel-old-server")
    a.goto(BASE + "/")
    expect(a.locator(".track", has_text=title)).to_be_visible()
    a.unroute("**/api/auth/sessions")
    print("ok old server: the panel explains it and the library works")


def start_b_on_this_device(b):
    first_screen(b)
    choose_storage(b, 0)
    b.wait_for_selector(".sidebar:visible, .tabbar:visible")
    song = {"name": "solo-aqui.webm", "mimeType": "audio/webm", "buffer": device_song()}
    b.set_input_files("[data-testid=import-input]", song)
    expect(b.locator(".track")).to_have_count(1, timeout=20_000)
    files = state(b)["files"]
    assert len(files) == 1, files
    return files


def move_b_to_cloudflare(b_context, b):
    cookie = {"name": "aske_session", "value": legacy_token(), "url": BASE}
    b_context.add_cookies([cookie])
    change_storage(b, 2)
    b.wait_for_selector(".page-header")
    expect(b.locator(".pair-card")).to_have_count(0)


def run(browser, errors, track):
    a_context, a = new_device(browser, errors, WINDOWS_UA)
    b_context, b = new_device(browser, errors, ANDROID_UA)
    connect_with_key(a)
    device_files = start_b_on_this_device(b)
    move_b_to_cloudflare(b_context, b)
    wait_saved(b, track[0])
    print("ok B: from this device to Cloudflare with a v1 token, song saved offline")
    check_legacy_listed_and_renamed(a, msg("sessions.browserOn", browser="Chrome", os="Android"))
    check_panel_states(a)
    check_nothing_deleted(b, track[0])
    check_close_while_offline(a, b_context, b, track, device_files)
    check_close_others(a, b, track[0], device_files)
    check_toast_on_this_device(a, b, track[0], device_files)
    check_old_server(a, track[1])
    a_context.close()
    b_context.close()


def main():
    os.makedirs(OUT, exist_ok=True)
    errors = []
    with sync_playwright() as playwright:
        api = playwright.request.new_context()
        # A clean list: sessions left by earlier runs are closed with the access key.
        res = api.post(f"{BASE}/api/auth/sessions/close-others", headers=BEARER)
        assert res.status == 200, (res.status, res.text())
        track = upload_song(api, uuid.uuid4().hex[:8])
        browser = playwright.chromium.launch(executable_path=CHROME, headless=True)
        try:
            run(browser, errors, track)
        finally:
            browser.close()
            api.delete(f"{BASE}/api/tracks/{track[0]}", headers=BEARER)
            api.dispose()
    assert not errors, errors
    print("ALL OK")


if __name__ == "__main__":
    main()
