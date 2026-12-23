"""Long libraries: only the rows near the screen are drawn, everything still works on the whole
list, and a slow connection does not hold the opening screen.

Needs the fakenative build (see README.md). The songs are written straight into IndexedDB.
"""

import os

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, PHONE, Network, set_up_phone_library

SONGS = 1000
MAX_ROWS = 60
LAST = f"Song {SONGS - 1:04d}"

INIT_SCRIPT = """
localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));
localStorage.setItem('aske:prefs', JSON.stringify({ mixesEnabled: false }));
"""

SEED = """async (count) => {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open('aske');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  const tx = db.transaction('tracks', 'readwrite');
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const name = String(i).padStart(4, '0');
    tx.objectStore('tracks').put({
      id: `longlist-${name}-abcdefgh`, title: `Song ${name}`, artist: `Artist ${i % 90}`,
      album: '', durationMs: 200000, sizeBytes: 4000000, bitrateKbps: 130, hasCover: false,
      kind: 'music', source: null, sourceRef: null, likedAt: null, createdAt: now - i * 1000,
      locations: { device: true }, mime: 'audio/webm',
    });
  }
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}"""

# Every row on screen must be a song, never the empty space of the ones not drawn.
GAPS = """() => {
  const box = document.querySelector('.main').getBoundingClientRect();
  const list = document.querySelector('.track-list').getBoundingClientRect();
  const from = Math.max(box.top, list.top) + 2;
  const to = Math.min(box.bottom, list.bottom) - 2;
  const rows = [...document.querySelectorAll('.track')].map((r) => r.getBoundingClientRect());
  const gaps = [];
  for (let y = from; y < to; y += 20)
    if (!rows.some((r) => r.top <= y + 1 && r.bottom >= y - 1)) gaps.push(y);
  return gaps;
}"""


def rows(page):
    return page.locator(".track")


def scroll_to(page, where):
    page.evaluate(
        "(w) => { const m = document.querySelector('.main'); m.scrollTop = w * m.scrollHeight; }",
        where,
    )
    page.wait_for_timeout(120)


def check_scroll(page):
    for step in (0, 0.13, 0.5, 0.77, 1, 0.31, 0):
        scroll_to(page, step)
        assert page.evaluate(GAPS) == [], f"empty space at {step}"
        assert 0 < rows(page).count() < MAX_ROWS, rows(page).count()
    scroll_to(page, 1)
    expect(rows(page).last).to_contain_text(LAST)
    assert rows(page).last.get_attribute("aria-posinset") == str(SONGS)
    expect(rows(page).last).to_be_in_viewport()
    print("ok scroll: few rows, no gaps, down to the last song")


def check_big_text(page):
    """Android's text size makes the rows taller."""
    page.add_style_tag(content=".track-title, .track-sub { font-size: 26px !important; }")
    for step in (0.5, 1, 0):
        scroll_to(page, step)
        scroll_to(page, step)
        assert page.evaluate(GAPS) == [], f"empty space with big text at {step}"
    scroll_to(page, 1)
    scroll_to(page, 1)
    expect(rows(page).last).to_contain_text(LAST)
    expect(rows(page).last).to_be_in_viewport()
    page.evaluate("() => document.head.querySelector('style:last-of-type').remove()")
    print("ok big text: taller rows are measured, still no gaps")


def check_search(page):
    scroll_to(page, 1)
    page.fill(".search input", LAST)
    expect(rows(page)).to_have_count(1)
    expect(rows(page).first).to_contain_text(LAST)
    page.fill(".search input", "")
    expect(rows(page).first).to_contain_text("Song 0000")
    assert page.evaluate(GAPS) == []
    print("ok search: finds a song that was not drawn, and the list comes back")


def check_select_and_play(page):
    scroll_to(page, 0)
    page.locator(".collection-actions .btn.small").first.click()
    rows(page).nth(1).locator(".track-main").click()
    scroll_to(page, 0.6)
    scroll_to(page, 0)
    expect(rows(page).nth(1)).to_have_class("track selected")
    page.locator(".selection-bar button", has_text="Todas").first.click()
    expect(page.locator(".selection-bar")).to_contain_text(str(SONGS))
    scroll_to(page, 1)
    expect(rows(page).last).to_have_class("track selected")
    page.locator(".collection-actions .btn.small").first.click()  # up there: it scrolls back
    scroll_to(page, 1)
    rows(page).last.locator(".track-main").click()
    expect(rows(page).last).to_have_class("track current")
    page.wait_for_function(
        "(n) => JSON.parse(localStorage.getItem('aske:player-v2'))?.context.length === n", arg=SONGS
    )
    print("ok select and play: they act on the whole list")


def check_return(page):
    """Coming back to the app reads the library again: nothing changed, nothing is drawn."""
    page.evaluate(
        """() => {
          window.__changes = 0;
          window.__saves = 0;
          const put = IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put = function (value, key) {
            if (String(key).startsWith('library:')) window.__saves++;
            return put.call(this, value, ...(key === undefined ? [] : [key]));
          };
          new MutationObserver((list) => { window.__changes += list.length; }).observe(
            document.querySelector('.track-list'), { childList: true, subtree: true });
          const now = Date.now;
          Date.now = () => now() + 120000;
          document.dispatchEvent(new Event('visibilitychange'));
        }"""
    )
    page.wait_for_timeout(1500)
    assert page.evaluate("() => window.__changes") == 0
    assert page.evaluate("() => window.__saves") == 0
    print("ok return: the list is neither drawn nor saved again")


def check_slow_start(page, net):
    net.hold_health = True
    page.goto(BASE + "/")
    page.wait_for_selector(".track", timeout=15000)
    opened = page.evaluate("() => performance.now()")
    assert opened < 4000, f"the slow server held the app for {opened:.0f} ms"
    expect(page.locator(".connection-banner")).to_have_count(0)
    net.release_health()
    print(f"ok slow start: the library opens in {opened:.0f} ms with the server not answering")


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=CHROME, headless=True)
        net = Network()
        context = browser.new_context(
            viewport=PHONE, has_touch=True, is_mobile=True, locale="es-ES", service_workers="block"
        )
        context.add_init_script(INIT_SCRIPT)
        context.route("**/*", net.handle)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(BASE + "/")
        set_up_phone_library(page)
        page.evaluate(SEED, SONGS)
        page.goto(BASE + "/")
        page.wait_for_selector(".track")
        check_scroll(page)
        check_big_text(page)
        check_search(page)
        check_select_and_play(page)
        check_return(page)
        check_slow_start(page, net)
        assert not errors, errors
        browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
