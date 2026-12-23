"""The song that is playing can be opened big and managed (menu, delete) on web.

Desktop (1280 px): the bar title opens the big player and the bar has a "more" button.
Phone width (400 px): the mini player opens the big player, whose "more" button opens the menu.
Deleting the playing song leaves no ghost player. Texts are read by key from the Spanish file.
Env vars: BASE, CHROME_PATH.
"""

import os
import re

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, song_bytes

ES = open(os.path.join(HERE, "..", "..", "src", "i18n", "es.ts"), encoding="utf-8").read()
INIT_SCRIPT = """localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));"""


def text(key):
    found = re.search(rf"'{re.escape(key)}':\s*\n?\s*'((?:[^'\\]|\\.)*)'", ES)
    return found.group(1).replace("\\'", "'")


def start(browser, width):
    context = browser.new_context(viewport={"width": width, "height": 800}, locale="es-ES")
    context.add_init_script(INIT_SCRIPT)
    page = context.new_page()
    page.goto(BASE + "/")
    page.get_by_role("button", name="Saltar").click()
    page.locator(".setup-option").nth(0).locator("button.btn").click()
    page.wait_for_selector(".sidebar:visible, .tabbar:visible")
    path = os.path.join(HERE, "media", "song.webm")
    if not os.path.exists(path):
        path = {"name": "song.webm", "mimeType": "audio/webm", "buffer": song_bytes()}
    page.set_input_files("[data-testid=import-input]", path)
    page.locator(".track").first.wait_for(timeout=20000)
    page.locator(".track .track-main").first.click()
    return page


def open_big(page, trigger):
    trigger.click()
    expect(page.locator(".now-playing")).to_be_visible()


def delete_from_menu(page):
    page.get_by_role("button", name=text("track.delete")).click()
    page.get_by_role("button", name=text("common.delete"), exact=True).click()
    expect(page.locator(".track")).to_have_count(0)
    expect(page.locator(".now-playing")).to_have_count(0)
    expect(page.locator(".player-bar, .mini-player")).to_have_count(0)
    page.wait_for_function("() => !history.state?.nowPlaying", timeout=5000)


def check_desktop(browser):
    page = start(browser, 1280)
    bar = page.locator(".player-bar")
    expect(bar).to_be_visible()
    open_big(page, bar.locator(".track-title"))
    page.keyboard.press("Escape")
    expect(page.locator(".now-playing")).to_have_count(0)
    bar.get_by_role("button", name=text("common.more")).click()
    delete_from_menu(page)
    print("ok desktop: title opens the big player, menu deletes the playing song")


def check_phone(browser):
    page = start(browser, 400)
    open_big(page, page.locator(".mini-player .open-area"))
    page.locator(".now-playing").get_by_role("button", name=text("common.more")).click()
    delete_from_menu(page)
    print("ok phone: big player menu deletes the playing song")


with sync_playwright() as pw:
    chrome = pw.chromium.launch(executable_path=CHROME, headless=True)
    check_desktop(chrome)
    check_phone(chrome)
    chrome.close()
