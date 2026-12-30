"""The notice about the updated privacy policy, for someone who already accepted the statistics.

Nothing new is sent before the answer; closing it changes nothing; "Accept" sends the day by day
data from then on; "Turn off the Recap" deletes what was sent and keeps the history on the device.
It is also looked at in es, en and eu at 360 px with large text.

Needs the fakenative build (see README.md). The Hub is answered by this test, so nothing leaves
the machine. SHOTS overrides the screenshot folder.
"""

import os
import re
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network, set_up_phone_library, wait_downloads, wait_for
from v26_study import CUT, ENLARGE
from v27_keep_share import LANGUAGES, NARROW, load_messages

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots28")
TEXTS = {language: load_messages(language) for language in LANGUAGES}
# Someone who accepted the extended data in an older version.
OLD_YES = """
if (!localStorage.getItem('aske:stats-consent-v2')) {
  localStorage.setItem('aske:stats-consent-v2', JSON.stringify('on'));
  localStorage.setItem('aske:stats-extra-consent', JSON.stringify('on'));
}
localStorage.setItem('aske:prefs', JSON.stringify({ mixesEnabled: false }));
"""
PREF = "(key) => JSON.parse(localStorage.getItem('aske:' + key))"


class Hub(Network):
    def __init__(self):
        super().__init__()
        self.reports = []
        self.erased = 0

    def handle(self, route):
        request = route.request
        if not urlsplit(request.url).path.endswith("/hub/v1/telemetry"):
            return super().handle(route)
        if request.method == "POST":
            self.reports.append(request.post_data_json)
        elif request.method == "DELETE":
            self.erased += 1
        headers = {f"access-control-allow-{name}": "*" for name in ("origin", "headers", "methods")}
        route.fulfill(status=204, headers=headers)


def msg(key, language="es"):
    return TEXTS[language][f"stats.consent.{key}"]


def open_phone(browser):
    net = Hub()
    context = browser.new_context(
        viewport=PHONE, device_scale_factor=2, has_touch=True, is_mobile=True,
        locale="es-ES", service_workers="block",
    )
    context.add_init_script(OLD_YES)
    context.route("**/*", net.handle)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE + "/")
    set_up_phone_library(page)
    page.fill(".dl-search input", "https://www.youtube.com/watch?v=song0000001")
    page.press(".dl-search input", "Enter")
    button = page.locator(".dl-link .btn.primary")
    if button.count():
        button.click()
    # The notice may open as soon as there is a song.
    wait_downloads(page, ["song0000001"])
    return net, context, page, errors


def notice(page, language="es"):
    return page.get_by_role("dialog", name=msg("updateTitle", language))


def assert_nothing_new(net):
    for report in net.reports:
        extra = report.get("extra") or {}
        assert "detail" not in extra and "setup" not in extra.get("profile", {}), extra


def check_look(page):
    cut = []
    for language in LANGUAGES:
        page.evaluate("(l) => localStorage.setItem('aske:language', JSON.stringify(l))", language)
        page.goto(BASE + "/")
        sheet = notice(page, language)
        expect(sheet).to_be_visible()
        expect(sheet.get_by_role("link")).to_have_attribute("href", re.compile("PRIVACY"))
        page.set_viewport_size(NARROW)
        page.evaluate(ENLARGE, 1.3)
        for key in ("updateAccept", "updateDecline"):
            button = sheet.get_by_role("button", name=msg(key, language))
            button.scroll_into_view_if_needed()
            expect(button).to_be_in_viewport(ratio=1)
        page.wait_for_timeout(300)
        page.screenshot(path=os.path.join(OUT, f"{language}-notice.png"))
        cut += [f"{language}: {line}" for line in page.evaluate(CUT, ".sheet")]
        page.set_viewport_size(PHONE)
    page.evaluate("() => localStorage.setItem('aske:language', JSON.stringify('es'))")
    page.goto(BASE + "/")
    assert not cut, cut


def check_accept(browser):
    net, context, page, errors = open_phone(browser)
    check_look(page)
    expect(page.locator(".boot-splash")).to_have_count(0)
    expect(notice(page)).to_be_visible()
    page.screenshot(path=os.path.join(OUT, "notice.png"))
    assert_nothing_new(net)
    page.keyboard.press("Escape")
    expect(notice(page)).to_have_count(0)
    page.reload()
    page.wait_for_selector(".tabbar")
    page.wait_for_timeout(1000)
    expect(notice(page)).to_have_count(0)
    assert page.evaluate(PREF, "stats-consent-v2") == "on"
    assert_nothing_new(net)
    print("ok closed: nothing changes, nothing new is sent and it does not come back at once")
    page.evaluate("() => localStorage.removeItem('aske:stats-prompt-snooze-until')")
    page.reload()
    expect(notice(page)).to_be_visible()
    # The answer does not hurry the next report: here it is made due.
    page.wait_for_timeout(1000)
    page.evaluate("() => localStorage.removeItem('aske:telemetry-last')")
    before = len(net.reports)
    notice(page).get_by_role("button", name=msg("updateAccept")).click()
    wait_for(page, lambda: len(net.reports) > before, "the report")
    extra = net.reports[-1]["extra"]
    assert extra["detail"] == {"days": [], "successes": {}}, extra
    assert extra["profile"]["setup"]["songs"] == {"device": 1, "drive": 0, "cloudflare": 0}, extra
    context.close()
    assert not errors, errors
    print("ok accept: the new data starts then, with nothing from before")


def check_turn_off(browser):
    net, context, page, errors = open_phone(browser)
    page.goto(BASE + "/")
    wait_for(page, lambda: net.reports, "the usual report")
    notice(page).get_by_role("button", name=msg("updateDecline")).click()
    wait_for(page, lambda: net.erased == 1, "the deletion")
    assert page.evaluate(PREF, "stats-consent-v2") == "off"
    assert page.evaluate(PREF, "stats-history-kept") is True
    assert_nothing_new(net)
    context.close()
    assert not errors, errors
    print("ok turn off: what was sent is deleted and the history stays on the device")


def main():
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=CHROME, headless=True)
        try:
            check_accept(browser)
            check_turn_off(browser)
        finally:
            browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
