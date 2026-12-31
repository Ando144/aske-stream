"""Settings by category, the home screen cards and the notifications (v0.27.0).

Every setting is in its category and the search takes to it, going back ends on the home screen and
old addresses still work. The new version card: "Later", back after 3 days (also after a reload) and
at once for a newer one. A tapped notification with the app open and closed, the permission given,
refused and not wanted, and never two cards. The new screens are also looked at in es, en and eu at
360 px with large text.

Needs the fakenative build (see README.md); `--web` checks the two settings that only the web has,
with the normal build. GitHub is answered by this test, which also holds the helpers of v30 and v31:
nothing leaves the machine. SHOTS overrides the screenshot folder. The checks can run on their own,
to split them between two processes: `python v29_settings_notices.py settings cards_look`.
"""

import os
import re
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network, set_up_phone_library, wait_for
from v26_study import CUT, ENLARGE

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots29")
I18N = os.path.join(HERE, "..", "..", "src", "i18n")
LANGUAGES = ["es", "en", "eu"]
NARROW = {"width": 360, "height": 740}
LARGE = 1.3
KEY = os.environ.get("ACCESS_KEY", "local-dev-access-key-change-me-0123456789")
MADRID = timezone(timedelta(hours=1))
NOW = datetime(2026, 12, 5, 12, 0, tzinfo=MADRID)
CORS = {f"access-control-allow-{name}": "*" for name in ("origin", "headers", "methods")}
# Texts cut on purpose (ellipsis, line clamp) or only for screen readers are not faults.
CUT_TEXTS = CUT.replace(
    "el.closest(own) ||",
    "el.closest(own) || el.closest('.sr-only') || getComputedStyle(el).textOverflow === 'ellipsis'"
    " || getComputedStyle(el).webkitLineClamp !== 'none' ||",
)
# What the app draws later inside something already enlarged would be enlarged twice.
SHRINK = """() => document.querySelectorAll('[data-enlarged]').forEach((e) => {
  e.style.fontSize = '';
  delete e.dataset.enlarged;
})"""
# Buttons on top of the text of their setting, or past the margin of the page.
COVERED = """() => {
  const page = document.querySelector('.settings-page');
  if (!page) return [];
  const bad = [];
  const style = getComputedStyle(page);
  const edge = page.getBoundingClientRect().right - parseFloat(style.paddingRight);
  for (const button of page.querySelectorAll('.btn')) {
    const box = button.getBoundingClientRect();
    if (box.width && box.right > edge + 1) bad.push(`past the margin: ${button.textContent}`);
    const text = button.parentElement.querySelector(':scope > .grow');
    if (!text || text.contains(button)) continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    const covers = [...range.getClientRects()].some((r) => r.right > box.left + 1
      && r.left < box.right - 1 && r.bottom > box.top + 1 && r.top < box.bottom - 1);
    if (covers) bad.push(`covers its text: ${button.textContent}`);
    if (box.width && text.getBoundingClientRect().width < 100)
      bad.push(`squeezes its text: ${button.textContent}`);
  }
  return bad;
}"""
SEED = """([store, rows, clear]) => new Promise((resolve, reject) => {
  const open = indexedDB.open('aske');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction(store, 'readwrite');
    if (clear) tx.objectStore(store).clear();
    rows.forEach((row) => tx.objectStore(store).put(row));
    tx.oncomplete = () => { open.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
})"""
ALL = """(store) => new Promise((resolve, reject) => {
  const open = indexedDB.open('aske');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const r = open.result.transaction(store).objectStore(store).getAll();
    r.onsuccess = () => { open.result.close(); resolve(r.result); };
    r.onerror = () => reject(r.error);
  };
})"""


def load_messages():
    """The texts of the three languages, read from the app's own files."""
    texts = {language: {} for language in LANGUAGES}
    entry = r"""'([\w.]+)':\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")"""
    for name in os.listdir(I18N):
        with open(os.path.join(I18N, name), encoding="utf-8") as file:
            blocks = re.split(r"^(?:export )?const ", file.read(), flags=re.M)
        for block in blocks[1:]:
            found = re.match(r"(?:\w*(En|Es|Eu)|(en|es|eu))\b", block)
            if not found:
                continue
            language = (found.group(1) or found.group(2)).lower()
            for key, value in re.findall(entry, block):
                texts[language][key] = value[1:-1].replace("\\'", "'").replace('\\"', '"')
    return texts


TEXTS = load_messages()


def msg(key, language="es", **values):
    text = TEXTS[language][key]
    for name, value in values.items():
        text = text.replace("{%s}" % name, str(value))
    return text


def release(version):
    name = f"aske-stream-{version}.apk"
    apk = {"name": name, "browser_download_url": f"https://github.com/{name}", "size": 9_000_000}
    return {"tag_name": f"v{version}", "body": "Notas", "assets": [apk]}


class Web(Network):
    """Also answers GitHub and keeps every address asked outside the app files."""

    def __init__(self, latest=None):
        super().__init__()
        self.latest = latest
        self.outside = []

    def handle(self, route):
        url = urlsplit(route.request.url)
        if url.netloc != urlsplit(BASE).netloc:
            self.outside.append(route.request)
        if url.hostname == "api.github.com":
            if self.latest is None:
                return route.fulfill(status=404, json={}, headers=CORS)
            return route.fulfill(json=release(self.latest), headers=CORS)
        super().handle(route)


def init_script(consent="off", extra=""):
    """Only what is not stored yet, so that a reload keeps what the app saved."""
    return f"""
const first = (key, value) => {{
  if (localStorage.getItem('aske:' + key) === null)
    localStorage.setItem('aske:' + key, JSON.stringify(value));
}};
first('stats-consent-v2', '{consent}');
first('stats-extra-consent', 'off');
first('stats-detail-consent', 'off');
first('prefs', {{ mixesEnabled: true }});
{extra}
"""


def new_context(browser, net, script, now=NOW, viewport=PHONE, **options):
    context = browser.new_context(
        viewport=viewport, locale="es-ES", timezone_id="Europe/Madrid", service_workers="block",
        **options,
    )
    context.clock.install(time=now)
    context.add_init_script(script)
    context.route("**/*", net.handle)
    return context


def new_page(context):
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    return page, errors


def onboard(page):
    page.goto(BASE + "/")
    set_up_phone_library(page)


def go(page, path):
    """Inside the app, without reloading it."""
    page.evaluate("(p) => history.pushState(null, '', p)", path)


def path_of(page):
    url = urlsplit(page.url)
    return url.path + (f"?{url.query}" if url.query else "")


def home(page):
    page.locator(".tabbar .tab").first.click()
    page.wait_for_selector("h1")


def seed(page, store, rows, clear=True):
    page.evaluate(SEED, [store, rows, clear])


def play_record(index, when, title, artist, album="", seconds=200, skipped=False):
    return {
        "id": f"p{index}", "trackId": f"t-{title}", "title": title, "artist": artist,
        "album": album, "startedAt": int(when.timestamp() * 1000), "listenedSec": seconds,
        "durationSec": 220, "skipped": skipped,
    }


def shot(page, folder, name, full=False):
    """A screenshot without toasts; `full` grows the window to show what scrolls."""
    size = page.viewport_size
    if full:
        extra = page.evaluate(
            "() => { const m = document.querySelector('.main'); return m.scrollHeight - m.clientHeight }"
        )
        page.set_viewport_size({"width": size["width"], "height": size["height"] + extra})
    page.wait_for_timeout(350)
    page.screenshot(
        path=os.path.join(folder, f"{name}.png"), style=".toasts { display: none !important; }"
    )
    if full:
        page.set_viewport_size(size)


class Look:
    """360 px and large text: screenshots, cut texts and sideways overflow."""

    def __init__(self, folder):
        self.folder = folder
        self.cut = []

    def large(self, page, name, scope="#root", full=True):
        before = page.viewport_size
        page.set_viewport_size(NARROW)
        page.evaluate(ENLARGE, LARGE)
        shot(page, self.folder, name, full)
        self.cut += [f"{name}: {line}" for line in page.evaluate(CUT_TEXTS, scope)]
        self.cut += [f"{name}: {line}" for line in page.evaluate(COVERED)]
        wide = page.evaluate("() => document.documentElement.scrollWidth")
        if wide > NARROW["width"]:
            self.cut.append(f"{name}: the page is {wide} px wide")
        page.evaluate(SHRINK)
        page.set_viewport_size(before)

    def check(self):
        assert not self.cut, "\n".join(self.cut)


def set_language(page, language, path="/"):
    page.evaluate("(l) => localStorage.setItem('aske:language', JSON.stringify(l))", language)
    page.goto(BASE + path)
    page.wait_for_selector("h1")


# ---------------- Settings ----------------

# (id, section, anchor, label) of what the Android app shows with the library on the phone.
DEVICE_SETTINGS = [
    ("offline", "music", None, "settings.offline"),
    ("reshuffle", "music", None, "settings.reshuffle"),
    ("data-saver", "music", "data-saver", "settings.dataSaver"),
    ("lyrics", "music", "lyrics-enabled", "lyrics.setting"),
    ("similar-own", "music", "similar-include-own", "settings.similarIncludeOwn"),
    ("crossfade", "music", "crossfade-seconds", "settings.crossfade"),
    ("taste", "music", "taste-enable", "taste.setting"),
    ("taste-clear", "music", None, "taste.clear"),
    ("mixes", "music", "mixes-enable", "mixes.setting"),
    ("mixes-data", "music", "mixes-mobile-data", "mixes.mobileData"),
    ("storage-space", "library", None, "storage.title"),
    ("storage-home", "library", None, "settings.storage"),
    ("copy-other", "library", None, "copy.fromOther"),
    ("other-device", "library", None, "otherDevice.open"),
    ("backup", "library", None, "backup.title"),
    ("recap-open", "recap", "setting-stats", "stats.settings.open"),
    ("stats-enable", "recap", "stats-enable", "stats.settings.enable"),
    ("stats-clear", "recap", "setting-stats", "stats.settings.clear"),
    ("notice-recap", "recap", "notice-recap", "notices.recapSwitch"),
    ("groups-share", "groups", "groups-consent", "groups.consent.label"),
    ("groups-wipe", "groups", None, "groups.wipe.title"),
    ("language", "app", "lang", "settings.language"),
    ("theme", "app", None, "settings.theme"),
    ("app-update", "app", None, "settingsMenu.appUpdate"),
    ("notice-updates", "app", "notice-updates", "notices.updateSwitch"),
    ("help-center", "help", None, "settings.helpCenter"),
    ("replay-intro", "help", None, "settings.replayIntro"),
    ("tips-reset", "help", None, "settings.resetTips"),
    ("about", "help", None, "settings.about"),
]
CLOUDFLARE_SETTINGS = [
    ("unpair", "library", None, "settings.unpair"),
    ("sessions", "library", None, "sessions.title"),
    ("server-update", "library", None, "serverUpdate.title"),
]
WEB_SETTINGS = [
    ("persistent", "library", None, "settings.persistent"),
    ("android-app", "app", None, "android.title"),
]
SECTIONS = ["music", "library", "recap", "groups", "app", "help"]


def open_settings(page):
    home(page)
    page.locator('.page-header a[href="/settings"]').click()
    expect(page.locator(".settings-search")).to_be_visible()


def check_setting(page, setting):
    """Searching it leads to its category, where it is marked and on screen."""
    ident, section, anchor, label = setting
    anchor = anchor or f"setting-{ident}"
    go(page, "/settings")
    page.locator(".settings-search input").fill(msg(label))
    result = page.locator(f'.settings-row[href="/settings/{section}?item={ident}"]')
    expect(result).to_have_count(1)
    result.click()
    target = page.locator(f"#{anchor}")
    expect(target).to_have_count(1)
    marked = page.locator("[data-flash]")
    expect(marked).to_have_count(1)
    expect(marked).to_be_in_viewport()


def check_settings(page, settings):
    open_settings(page)
    expect(page.locator(".settings-row")).to_have_count(len(SECTIONS))
    failed = []
    for setting in settings:
        try:
            check_setting(page, setting)
        except AssertionError as error:
            failed.append(f"{setting[0]}: {str(error).splitlines()[0]}")
    for section in SECTIONS:
        go(page, f"/settings/{section}")
        expect(page.locator(".settings-header h1")).to_be_visible()
        shot(page, OUT, f"section-{section}", full=True)
    return failed


def check_search_and_back(page):
    open_settings(page)
    search = page.locator(".settings-search input")
    search.fill("zzzz")
    expect(page.get_by_text(msg("settingsMenu.noResults"))).to_be_visible()
    search.fill("")
    shot(page, OUT, "menu")
    # Menu -> category -> app's arrow -> menu -> Android's Back -> home.
    page.locator('.settings-row[href="/settings/app"]').click()
    page.get_by_role("button", name=msg("common.back")).click()
    expect(page.locator(".settings-search")).to_be_visible()
    assert path_of(page) == "/settings"
    page.go_back()
    wait_for(page, lambda: path_of(page) == "/", "the home screen")
    # Opened straight on a category: the arrow goes to the menu.
    page.goto(BASE + "/settings/help")
    page.get_by_role("button", name=msg("common.back")).click()
    wait_for(page, lambda: path_of(page) == "/settings", "the menu")
    print("ok settings: search, no results and going back")


def check_old_links(page):
    page.goto(BASE + "/settings")
    expect(page.locator(".settings-row")).to_have_count(len(SECTIONS))
    page.goto(BASE + "/settings/nope")
    wait_for(page, lambda: path_of(page) == "/settings", "an unknown category to show the menu")
    for path in ("/offline", "/recap", "/radio", "/download"):
        page.goto(BASE + path)
        expect(page.locator("h1")).to_be_visible()
        assert path_of(page) == path, path_of(page)
    print("ok old addresses")


def run_settings(browser):
    net = Web()
    context = new_context(browser, net, init_script(extra="first('taste-consent-v1', 'on');"))
    page, errors = new_page(context)
    onboard(page)
    # Reported at the end, so that the rest is still checked.
    lost = check_settings(page, DEVICE_SETTINGS)
    print(f"{len(DEVICE_SETTINGS) - len(lost)} of {len(DEVICE_SETTINGS)} settings reached")
    check_search_and_back(page)
    check_old_links(page)
    look = Look(OUT)
    for language in LANGUAGES:
        set_language(page, language, "/settings")
        look.large(page, f"{language}-menu")
        for section in SECTIONS:
            go(page, f"/settings/{section}")
            page.wait_for_selector(".settings-header h1")
            look.large(page, f"{language}-section-{section}")
    context.close()
    assert not errors, errors
    look.check()
    print("ok settings: no cut texts in es, en and eu at 360 px with large text")
    assert not lost, lost


def run_cloudflare_settings(browser):
    net = Web()
    context = new_context(browser, net, init_script())
    page, errors = new_page(context)
    page.goto(BASE + "/")
    page.get_by_role("button", name=msg("welcome.skip")).click()
    page.locator(".setup-option").nth(2).locator("button.btn").click()
    page.locator(".pair-other summary").click()
    page.fill("#key", KEY)
    page.locator(".pair-other button[type=submit]").click()
    page.wait_for_selector(".tabbar")
    lost = check_settings(page, CLOUDFLARE_SETTINGS)
    context.close()
    assert not errors + lost, errors + lost
    print("ok settings: the Cloudflare ones too")


# ---------------- Cards and notifications ----------------


def notices(page):
    return page.evaluate("() => window.__notices")


def card(page, title):
    return page.get_by_role("region", name=title, exact=True)


def update_card(page, version, language="es"):
    return card(page, msg("update.available", language, version=version))


def ask_card(page, language="es"):
    return card(page, msg("notices.askTitle", language))


def month_card(page):
    return card(page, msg("notices.recapMonth", month="noviembre"))


def one_card(page, expected):
    expect(expected).to_be_visible()
    expect(page.locator(".home-card")).to_have_count(1)


def seed_november(page):
    when = datetime(2026, 11, 14, 18, 0, tzinfo=MADRID)
    seed(page, "plays", [play_record(i, when + timedelta(hours=i), f"Song {i}", "Izaro") for i in range(3)])


def run_update_card(browser):
    net = Web(latest="0.28.0")
    context = new_context(browser, net, init_script())
    page, errors = new_page(context)
    onboard(page)
    home(page)
    one_card(page, update_card(page, "0.28.0"))
    wait_for(page, lambda: "v:0.28.0" in notices(page)["seen"], "the version marked as seen")
    shot(page, OUT, "card-update")
    # Restarted within 12 h with GitHub not answering: still offered.
    net.latest = None
    page.reload()
    one_card(page, update_card(page, "0.28.0"))
    page.get_by_role("button", name=msg("notices.updateLater")).click()
    expect(page.locator(".home-card h2", has_text="0.28.0")).to_have_count(0)
    page.reload()
    expect(ask_card(page)).to_be_visible()
    expect(update_card(page, "0.28.0")).to_have_count(0)
    # Settings keeps it, without "Later".
    go(page, "/settings")
    pinned = update_card(page, "0.28.0")
    expect(pinned).to_be_visible()
    expect(pinned.get_by_role("button", name=msg("notices.updateLater"))).to_have_count(0)
    shot(page, OUT, "card-update-settings")
    for later, visible in ((timedelta(days=2, hours=23), False), (timedelta(days=3, minutes=5), True)):
        page.clock.set_system_time(NOW + later)
        page.goto(BASE + "/")
        expect(page.locator(".home-card")).to_have_count(1)
        expect(update_card(page, "0.28.0")).to_have_count(1 if visible else 0)
    print("ok update: later hides it 3 days, also after reloading; Settings keeps it")
    # A newer version does not wait, and installing walks through the download.
    page.get_by_role("button", name=msg("notices.updateLater")).click()
    net.latest = "0.29.0"
    page.clock.set_system_time(NOW + timedelta(days=4))
    page.reload()
    one_card(page, update_card(page, "0.29.0"))
    page.get_by_role("button", name=msg("update.install")).click()
    one_card(page, update_card(page, "0.29.0"))
    expect(page.get_by_role("alert")).to_have_count(0)
    context.close()
    assert not errors, errors
    print("ok update: a newer version shows at once and can be installed")


def run_one_card(browser):
    """Update, then the finished Recap, then the question: never two at once."""
    net = Web(latest="0.28.0")
    context = new_context(browser, net, init_script("on"))
    page, errors = new_page(context)
    onboard(page)
    home(page)
    seed_november(page)
    page.reload()
    one_card(page, update_card(page, "0.28.0"))
    page.get_by_role("button", name=msg("notices.updateLater")).click()
    one_card(page, month_card(page))
    wait_for(page, lambda: "m:2026-11" in notices(page)["seen"], "the Recap marked as seen")
    shot(page, OUT, "card-recap")
    page.get_by_role("button", name=msg("notices.recapClose")).click()
    one_card(page, ask_card(page))
    shot(page, OUT, "card-ask")
    page.reload()
    one_card(page, ask_card(page))
    expect(month_card(page)).to_have_count(0)
    context.close()
    # Looking at December keeps the card of November. "See my Recap" opens that month and the card
    # does not come back.
    context = new_context(browser, Web(), init_script("on"))
    page, more = new_page(context)
    onboard(page)
    home(page)
    seed_november(page)
    page.reload()
    one_card(page, month_card(page))
    go(page, "/recap")
    expect(page.get_by_text(msg("stats.empty"))).to_be_visible()
    home(page)
    one_card(page, month_card(page))
    page.get_by_role("button", name=msg("notices.recapOpen")).click()
    wait_for(page, lambda: path_of(page) == "/recap?month=2026-11", "that month")
    home(page)
    expect(month_card(page)).to_have_count(0)
    context.close()
    assert not errors + more, errors + more
    print("ok cards: one at a time, update, Recap and question")


def permission_missing(page):
    return page.get_by_text(msg("notices.permissionMissing"))


def run_permission(browser):
    for answer in (True, False, None):
        script = init_script()
        if answer is False:
            script += "window.__noticesAnswer = false;"
        context = new_context(browser, Web(), script)
        page, errors = new_page(context)
        onboard(page)
        home(page)
        expect(page.locator(".home-card")).to_have_count(0)
        page.reload()
        one_card(page, ask_card(page))
        button = "notices.askNo" if answer is None else "notices.askYes"
        page.get_by_role("button", name=msg(button)).click()
        expect(page.locator(".home-card")).to_have_count(0)
        expect(page.locator(".toast", has_text=msg("notices.permissionHelp"))).to_have_count(
            1 if answer is False else 0
        )
        state = notices(page)
        assert state["requests"] == (0 if answer is None else 1), state
        assert state["granted"] is (answer is True), state
        go(page, "/settings/app")
        switch = page.locator("#notice-updates")
        expect(switch).to_be_checked()
        expect(permission_missing(page)).to_have_count(0 if answer else 1)
        if answer is False:
            page.get_by_role("button", name=msg("notices.permissionButton")).click()
            expect(page.get_by_role("main").get_by_text(msg("notices.permissionHelp"))).to_be_visible()
            shot(page, OUT, "permission-refused", full=True)
        if answer is None:
            page.get_by_role("button", name=msg("notices.permissionButton")).click()
            expect(permission_missing(page)).to_have_count(0)
        assert notices(page)["config"]["updates"] is True
        # By its text: the switch itself can be behind the tab bar, where a forced click taps a tab.
        page.locator("label[for=notice-updates]").click()
        wait_for(page, lambda: notices(page)["config"]["updates"] is False, "updates off")
        page.goto(BASE + "/")
        expect(page.locator(".tabbar")).to_be_visible()
        expect(ask_card(page)).to_have_count(0)
        context.close()
        assert not errors, errors
    print("ok permission: given, refused and not wanted; the question is asked once")


def run_recap_switch(browser):
    context = new_context(browser, Web(), init_script("on"))
    page, errors = new_page(context)
    onboard(page)
    home(page)
    seed_november(page)
    page.goto(BASE + "/settings/recap")
    wait_for(page, lambda: (notices(page) or {}).get("config"), "the configuration")
    wait_for(page, lambda: notices(page)["config"]["recaps"] is True, "recaps on")
    assert notices(page)["config"]["playMonths"] == ["2026-11"], notices(page)
    page.locator("#stats-enable").click(force=True)
    confirm = page.locator(".dialog, .sheet")
    if confirm.count():
        confirm.locator(".btn").last.click()
    wait_for(page, lambda: notices(page)["config"]["recaps"] is False, "recaps off with the Recap")
    page.goto(BASE + "/")
    expect(page.locator(".tabbar")).to_be_visible()
    expect(month_card(page)).to_have_count(0)
    context.close()
    context = new_context(browser, Web(), init_script("on"))
    page, more = new_page(context)
    onboard(page)
    home(page)
    seed_november(page)
    page.goto(BASE + "/settings/recap")
    page.locator("#notice-recap").click(force=True)
    wait_for(page, lambda: (notices(page)["config"] or {}).get("recaps") is False, "recaps off")
    page.goto(BASE + "/")
    expect(page.locator(".tabbar")).to_be_visible()
    expect(month_card(page)).to_have_count(0)
    context.close()
    assert not errors + more, errors + more
    print("ok switches: turning off the Recap or its notice sends recaps: false and hides the card")


def run_taps(browser):
    targets = {
        "update": "/settings",
        "recap-month": "/recap?month=2026-11",
        "recap-year": "/recap/2025",
    }
    context = new_context(browser, Web(latest="0.28.0"), init_script("on"))
    page, errors = new_page(context)
    onboard(page)
    home(page)
    when = datetime(2025, 6, 1, 12, 0, tzinfo=MADRID)
    seed(page, "plays", [play_record(0, when, "Old song", "Itoiz")])
    for target, path in targets.items():
        home(page)
        page.evaluate("(t) => window.__fakeNotices.tap(t)", target)
        wait_for(page, lambda: path_of(page) == path, f"{target} with the app open")
    expect(page.locator(".stories")).to_be_visible()
    page.keyboard.press("Escape")
    for target, path in targets.items():
        page.goto(f"{BASE}/?notice={target}")
        wait_for(page, lambda: urlsplit(page.url).path == urlsplit(path).path, f"{target} closed")
        wait_for(page, lambda: path_of(page) == path, f"{target} closed, with its month")
    page.goto(BASE + "/?notice=update")
    expect(update_card(page, "0.28.0")).to_be_visible()
    context.close()
    assert not errors, errors
    print("ok notifications: tapped with the app open and closed")


def run_cards_look(browser):
    look = Look(OUT)
    net = Web(latest="0.28.0")
    context = new_context(browser, net, init_script("on"))
    page, errors = new_page(context)
    onboard(page)
    home(page)
    seed_november(page)
    for language in LANGUAGES:
        page.evaluate("() => localStorage.removeItem('aske:notices-update-later')")
        page.evaluate("() => localStorage.removeItem('aske:notices-recap-done')")
        set_language(page, language)
        expect(update_card(page, "0.28.0", language)).to_be_visible()
        look.large(page, f"{language}-card-update", full=False)
        set_language(page, language, "/settings")
        expect(update_card(page, "0.28.0", language)).to_be_visible()
        look.large(page, f"{language}-card-update-settings")
        set_language(page, language)
        page.get_by_role("button", name=msg("notices.updateLater", language)).click()
        expect(page.get_by_role("button", name=msg("notices.recapOpen", language))).to_be_visible()
        look.large(page, f"{language}-card-recap", full=False)
        page.get_by_role("button", name=msg("notices.recapClose", language)).click()
        expect(ask_card(page, language)).to_be_visible()
        look.large(page, f"{language}-card-ask", full=False)
        for section, switch in (("app", "#notice-updates"), ("recap", "#notice-recap")):
            set_language(page, language, f"/settings/{section}")
            expect(permission_missing_in(page, language)).to_be_visible()
            page.locator(switch).scroll_into_view_if_needed()
            look.large(page, f"{language}-switch-{section}")
    context.close()
    assert not errors, errors
    look.check()
    print("ok look: cards and switches in es, en and eu at 360 px with large text")


def permission_missing_in(page, language):
    return page.get_by_text(msg("notices.permissionMissing", language))


def run_web(browser):
    context = new_context(browser, Web(), init_script())
    page, errors = new_page(context)
    onboard(page)
    lost = check_settings(page, WEB_SETTINGS)
    assert not lost, lost
    for section, anchor in (("app", "#setting-app-update"), ("app", "#notice-updates")):
        go(page, f"/settings/{section}")
        expect(page.locator(".settings-header h1")).to_be_visible()
        expect(page.locator(anchor)).to_have_count(0)
    go(page, "/settings/recap")
    expect(page.get_by_text(msg("notices.recapHintWeb"))).to_be_visible()
    home(page)
    page.reload()
    expect(page.locator(".tabbar")).to_be_visible()
    expect(page.locator(".home-card")).to_have_count(0)
    context.close()
    assert not errors, errors
    print("ok web: its own settings, no updates nor permission question")


def run_checks(checks, folder):
    """Runs the checks named in the command line, or all; the failures are listed at the end."""
    os.makedirs(folder, exist_ok=True)
    asked = [arg for arg in sys.argv[1:] if not arg.startswith("--")]
    unknown = set(asked) - {check.__name__.removeprefix("run_") for check in checks}
    if unknown:
        sys.exit(f"unknown checks: {unknown}")
    if asked:
        checks = [check for check in checks if check.__name__.removeprefix("run_") in asked]
    failed = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=CHROME, headless=True)
        try:
            for check in checks:
                try:
                    check(browser)
                except Exception as error:
                    failed.append(f"{check.__name__}: {error}")
                    print(f"FAIL {check.__name__}: {str(error)[:1500]}")
                    for context in browser.contexts:
                        context.close()
        finally:
            browser.close()
    if failed:
        sys.exit(f"{len(failed)} checks failed")
    print("ALL OK")


def main():
    phone = [
        run_settings, run_cloudflare_settings, run_update_card, run_one_card, run_permission,
        run_recap_switch, run_taps, run_cards_look,
    ]
    run_checks([run_web] if "--web" in sys.argv else phone, OUT)


if __name__ == "__main__":
    main()
