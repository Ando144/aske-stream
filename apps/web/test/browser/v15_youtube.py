"""v0.15: YouTube changes and the downloader fixes itself, or tells the user it is waiting.

Needs the fakenative build (see README.md). In the fake, "ytfix" songs only download once the
nightly engine is installed and "ytchg" songs never do. Nothing leaves the machine: the helpers of
v9_095.py answer the Hub and the pictures. SHOTS overrides the screenshot folder.
"""

import os

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import open_tab, set_up_phone_library, wait_downloads

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots15")
WATCH = "https://www.youtube.com/watch?v="

# The consent sheet would otherwise open by itself and cover the screen.
INIT_SCRIPT = """localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));"""


def shot(page, name):
    page.wait_for_timeout(500)
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=".toasts { display: none !important; }")


def paste_link(page, video_id):
    page.fill(".dl-search input", WATCH + video_id)
    page.press(".dl-search input", "Enter")
    link_button = page.locator(".dl-link .btn.primary")
    if link_button.count():
        link_button.click()


def calls(page):
    return page.evaluate("() => window.__fakeNative.calls")


def check_fixed_by_update(page):
    open_tab(page, "Descargar")
    paste_link(page, "ytfix000001")
    wait_downloads(page, ["ytfix000001"])
    updates = [c for c in calls(page) if c.startswith("update ")]
    assert updates == ["update stable", "update nightly"], updates
    expect(page.locator(".dlh-engine")).to_have_count(0)
    shot(page, "01-arreglada")
    print("ok fixed: stable then nightly update, song saved, no notice")


def check_parked(page):
    paste_link(page, "ytchg000001")
    notice = page.locator(".dlh-engine", has_text="YouTube ha cambiado algo")
    expect(notice).to_be_visible(timeout=20000)
    expect(notice.get_by_role("button", name="Probar ahora")).to_be_visible()
    shot(page, "02-en-espera")
    print("ok parked: notice with Try now when no engine fixes it")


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
    context.add_init_script(INIT_SCRIPT)
    context.route("**/*", net.handle)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE + "/")
    set_up_phone_library(page)
    check_fixed_by_update(page)
    check_parked(page)
    context.close()
    assert not errors, errors


def main():
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=CHROME, headless=True)
        try:
            run(browser)
        finally:
            browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
