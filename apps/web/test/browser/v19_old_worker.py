"""v0.18: a Cloudflare Worker that has not been updated (phase 15).

The Worker is simulated by answering `/api/health` with an old version.
Phone mode (default) needs the fakenative build: the banner shows once, Settings lists what is
missing and opens the help article, the playlist menu has no "take out of the library", and a pasted
SoundCloud link has no download button. Then the Worker "updates" and everything comes back.
`--web` needs the normal build: with an old Worker "Load more" is answered by the Hub, and with a
current one by the Worker itself.
Texts are read from the app's Spanish files by key, so the test does not depend on the wording.
SHOTS overrides the screenshot folder. Env vars: BASE, CHROME_PATH.
"""

import json
import os
import re
import sys

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots19")
SRC = os.path.join(HERE, "..", "..", "src")
I18N = os.path.join(SRC, "i18n")
KEY = "local-dev-access-key-change-me-0123456789"
OLD_VERSION = "0.9.0"
SOUNDCLOUD_LINK = "https://soundcloud.com/some-artist/some-song"
PLAYLIST_NAME = "Old worker list"
SEARCH_TEXT = "itoiz"
INIT_SCRIPT = """localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));"""
CORS = {"access-control-allow-origin": "*"}
HUB_RESULTS = [
    {"videoId": f"hubsong000{n}", "title": f"Hub result {n}", "author": "Hub", "duration": 100}
    for n in (1, 2)
]
FILES = [
    ("es.ts", None),
    ("oldWorker.ts", "oldWorkerEs"),
    ("cloudflareSetup.ts", "cloudflareSetupEs"),
    ("libraryScope.ts", "libraryScopeEs"),
    ("youtubeMore.ts", "youtubeMoreEs"),
]


def spanish_part(file, name):
    text = open(os.path.join(I18N, file), encoding="utf-8").read()
    if name is None:
        return text
    return text.split(f"export const {name}")[1].split("export const ")[0]


def load_messages():
    text = "\n".join(spanish_part(*item) for item in FILES)
    pattern = r"^\s*'([\w.]+)':\s*\n?\s*'((?:[^'\\]|\\.)*)',?$"
    return {m.group(1): m.group(2).replace("\\'", "'") for m in re.finditer(pattern, text, re.M)}


MESSAGES = load_messages()


def msg(key):
    return MESSAGES[key]


def app_version():
    path = os.path.join(HERE, "..", "..", "package.json")
    return json.load(open(path, encoding="utf-8"))["version"]


def help_title(article_id):
    text = open(os.path.join(SRC, "help", "articles", "cloudflareSetup.ts"), encoding="utf-8").read()
    after = text.split(f"id: '{article_id}'")[1]
    return re.search(r"es: '((?:[^'\\]|\\.)*)'", after).group(1).replace("\\'", "'")


def shot(page, name):
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=".toasts { display: none !important; }")


def answer_health(page, version):
    """Every `/api/health` answer from now on carries this Worker version."""
    page.unroute("**/api/health")
    page.route("**/api/health", lambda r: r.fulfill(json={"ok": True, "version": version}))


def new_page(browser, errors, *, touch):
    context = browser.new_context(
        viewport=PHONE,
        device_scale_factor=2,
        has_touch=touch,
        is_mobile=touch,
        locale="es-ES",
        service_workers="block",
    )
    context.add_init_script(INIT_SCRIPT)
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    return context, page


def link_cloudflare(page):
    page.get_by_role("button", name="Saltar").click()
    page.wait_for_selector(".setup-option")
    page.locator(".setup-option").nth(2).locator("button.btn").click()
    page.locator(".pair-other summary").click()
    page.fill("#key", KEY)
    page.locator(".pair-other button[type=submit]").click()
    page.wait_for_selector(".page-header")


def open_settings_panel(page):
    page.goto(BASE + "/settings/library")
    panel = page.locator(".panel", has_text=msg("serverUpdate.title"))
    expect(panel.first).to_be_visible()
    return panel.first


def create_playlist(page):
    page.goto(BASE + "/playlists")
    page.get_by_label(msg("playlists.new")).first.click()
    page.locator(".dialog input").fill(PLAYLIST_NAME)
    page.locator(".dialog .btn.primary").click()
    expect(page.locator(".card-title", has_text=PLAYLIST_NAME).first).to_be_visible()


def open_playlist_menu(page):
    page.goto(BASE + "/playlists")
    page.get_by_label(msg("playlists.menu")).first.click()
    expect(page.locator(".menu-item").first).to_be_visible()


def check_old_phone(page):
    page.goto(BASE + "/")
    banner = page.locator(".server-banner")
    expect(banner).to_be_visible()
    expect(banner).to_contain_text(msg("oldWorker.banner"))
    shot(page, "01-banner")
    banner.get_by_label(msg("serverUpdate.dismiss")).click()
    expect(banner).to_have_count(0)
    page.reload()
    page.wait_for_selector(".page-header")
    page.wait_for_timeout(1000)
    expect(page.locator(".server-banner")).to_have_count(0)
    print("ok banner: shown once, closed, not back after a reload")

    panel = open_settings_panel(page)
    expect(panel).to_contain_text(msg("oldWorker.title"))
    for feature in ("searchMore", "uploadCancels", "hidePlaylists", "redownload", "audioSites"):
        expect(panel).to_contain_text(msg(f"oldWorker.feature.{feature}"))
    # Pairing arrived with 0.6.0, so a 0.9.0 Worker has it.
    expect(panel).not_to_contain_text(msg("oldWorker.feature.pairing"))
    shot(page, "02-settings-old")
    panel.locator(".help-link").click()
    expect(page.get_by_role("dialog", name=help_title("cloudflare-old"))).to_be_visible()
    shot(page, "03-help")
    page.get_by_label(msg("common.close")).last.click()
    print("ok settings: missing features listed, help opens cloudflare-old")

    open_playlist_menu(page)
    expect(page.get_by_text(msg("scope.hide"))).to_have_count(0)
    shot(page, "04-menu-old")
    page.keyboard.press("Escape")
    print("ok menu: no 'take out of the main library'")


def check_old_audio_link(page):
    page.goto(BASE + "/download")
    page.wait_for_selector(".dl-search")
    intro = page.locator(".dl-intro .icon-btn")
    if intro.count():
        intro.click()
    page.fill(".dl-search input", SOUNDCLOUD_LINK)
    expect(page.get_by_text(msg("oldWorker.linkNeedsUpdate"))).to_be_visible()
    expect(page.get_by_role("link", name=msg("oldWorker.linkOpenSettings"))).to_be_visible()
    expect(page.get_by_role("button", name=msg("shareIn.download"))).to_have_count(0)
    shot(page, "05-link-old")
    print("ok link: SoundCloud card without a download button, with the sentence")


def check_current_phone(page):
    answer_health(page, app_version())
    page.goto(BASE + "/")
    page.wait_for_selector(".page-header")
    page.wait_for_timeout(1000)
    expect(page.locator(".server-banner")).to_have_count(0)
    panel = open_settings_panel(page)
    expect(panel).to_contain_text(msg("serverUpdate.upToDate"))
    expect(panel).not_to_contain_text(msg("oldWorker.title"))
    shot(page, "06-settings-current")
    open_playlist_menu(page)
    expect(page.get_by_text(msg("scope.hide"))).to_be_visible()
    shot(page, "07-menu-current")
    print("ok updated: no banner, 'up to date', 'take out of the library' is back")


def run_phone(browser, errors):
    context, page = new_page(browser, errors, touch=True)
    answer_health(page, OLD_VERSION)
    page.goto(BASE + "/")
    page.wait_for_selector(".welcome-card")
    link_cloudflare(page)
    create_playlist(page)
    check_old_phone(page)
    check_old_audio_link(page)
    check_current_phone(page)
    context.close()


def hub_search(route, seen):
    seen.append(route.request.url)
    body = {"results": HUB_RESULTS, "continuation": "next-page"}
    route.fulfill(json=body, headers=CORS)


def search_and_count(page, seen_hub, seen_worker):
    page.goto(BASE + "/download")
    page.wait_for_selector(".dl-search")
    intro = page.locator(".dl-intro .icon-btn")
    if intro.count():
        intro.click()
    page.fill(".dl-search input", SEARCH_TEXT)
    page.press(".dl-search input", "Enter")
    page.wait_for_selector(".dl-result")
    return len(seen_hub), len(seen_worker)


def run_web(browser, errors):
    context, page = new_page(browser, errors, touch=False)
    seen_hub, seen_worker = [], []
    page.route("**/hub/v1/search**", lambda r: hub_search(r, seen_hub))
    page.route(
        "**/api/youtube/search**",
        lambda r: (
            seen_worker.append(r.request.url),
            r.fulfill(json={"results": HUB_RESULTS[:1], "continuation": "w"}),
        ),
    )
    answer_health(page, OLD_VERSION)
    page.goto(BASE + "/")
    page.wait_for_selector(".welcome-card")
    link_cloudflare(page)

    hub, worker = search_and_count(page, seen_hub, seen_worker)
    assert hub == 1 and worker == 0, (hub, worker, seen_worker)
    expect(page.locator(".dl-result")).to_have_count(2)
    more = page.locator(".dl-more")
    expect(more).to_have_text(msg("dl.loadMore"))
    shot(page, "08-web-old-search")
    more.click()
    for _ in range(20):
        if len(seen_hub) >= 2:
            break
        page.wait_for_timeout(250)
    assert len(seen_hub) >= 2, seen_hub
    assert "continuation=next-page" in seen_hub[-1], seen_hub[-1]
    print("ok web old: search and 'load more' go through the Hub")

    answer_health(page, app_version())
    page.reload()
    page.wait_for_selector(".page-header")
    page.wait_for_timeout(500)
    hub_before = len(seen_hub)
    search_and_count(page, seen_hub, seen_worker)
    assert len(seen_hub) == hub_before and len(seen_worker) == 1, (seen_hub, seen_worker)
    expect(page.locator(".dl-more")).to_have_text(msg("dl.loadMore"))
    shot(page, "09-web-current-search")
    print("ok web current: the search goes to the Worker")
    context.close()


def main():
    os.makedirs(OUT, exist_ok=True)
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=CHROME, headless=True)
        try:
            (run_web if "--web" in sys.argv else run_phone)(browser, errors)
        finally:
            browser.close()
    assert not errors, errors
    print("ALL OK")


if __name__ == "__main__":
    main()
