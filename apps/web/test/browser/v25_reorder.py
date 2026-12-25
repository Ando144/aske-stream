"""Reordering a long playlist: few rows are drawn, and the dragged song ends where it was dropped
even when the list scrolls by itself meanwhile, with the finger, the mouse or the keyboard.

Needs the fakenative build (see README.md). The songs are written straight into IndexedDB.
"""

import re

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, PHONE, Finger, Network, set_up_phone_library
from v23_long_list import INIT_SCRIPT, MAX_ROWS, SEED, SONGS

PLAYLIST = "reorder-long-abcdefgh"

SEED_PLAYLIST = """async ([id, count]) => {
  const db = await new Promise((resolve) => {
    const open = indexedDB.open('aske');
    open.onsuccess = () => resolve(open.result);
  });
  const tx = db.transaction('playlists', 'readwrite');
  tx.objectStore('playlists').put({
    id, name: 'Long', description: '', createdAt: 1, updatedAt: 1,
    trackIds: Array.from({ length: count },
      (_, i) => `longlist-${String(i).padStart(4, '0')}-abcdefgh`),
  });
  await new Promise((resolve) => { tx.oncomplete = resolve; });
  db.close();
}"""

SAVED = """async (id) => {
  const db = await new Promise((resolve) => {
    const open = indexedDB.open('aske');
    open.onsuccess = () => resolve(open.result);
  });
  const saved = await new Promise((resolve) => {
    const get = db.transaction('playlists').objectStore('playlists').get(id);
    get.onsuccess = () => resolve(get.result.trackIds);
  });
  db.close();
  return saved.map((track) => Number(track.split('-')[1]));
}"""

GAPS = """() => {
  const box = document.querySelector('.main').getBoundingClientRect();
  const rows = [...document.querySelectorAll('.sortable-row')].map((r) => r.getBoundingClientRect());
  const list = document.querySelector('.sortable-row').parentElement.getBoundingClientRect();
  const gaps = [];
  for (let y = Math.max(box.top, list.top) + 2; y < Math.min(box.bottom, list.bottom) - 2; y += 20)
    if (!rows.some((r) => r.top <= y + 1 && r.bottom >= y - 1)) gaps.push(y);
  return gaps;
}"""


def rows(page):
    return page.locator(".sortable-row")


def row(page, number):
    return rows(page).filter(has_text=f"Song {number:04d}")


def saved(page):
    return page.evaluate(SAVED, PLAYLIST)


def scroll_top(page):
    return page.evaluate("() => document.querySelector('.main').scrollTop")


def scroll_to(page, where):
    page.evaluate(
        "(w) => { const m = document.querySelector('.main'); m.scrollTop = w * m.scrollHeight; }",
        where,
    )
    page.wait_for_timeout(150)


def grip(page, number):
    box = row(page, number).locator(".drag-handle").bounding_box()
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def open_reorder(page):
    page.goto(BASE + "/")
    page.wait_for_selector(".track")
    page.evaluate(
        "(p) => { history.pushState(null, '', p); dispatchEvent(new PopStateEvent('popstate')); }",
        f"/playlist/{PLAYLIST}",
    )
    page.locator(".collection-actions button:has(.lucide-arrow-up-down)").click()
    page.wait_for_selector(".sortable-row")


def check_move(page, before, number):
    """The saved order is the old one with only that song moved, next to what the screen shows."""
    page.wait_for_timeout(500)
    after = saved(page)
    assert after != before, "nothing moved"
    assert [n for n in after if n != number] == [n for n in before if n != number]
    place = after.index(number)
    expect(page.locator(".sortable-row.dragging")).to_have_count(0)
    shown = [int(re.search(r"Song (\d+)", text)[1]) for text in rows(page).all_inner_texts()]
    assert number in shown, "the dropped song is not on screen"
    first = place - shown.index(number)
    assert shown == after[first : first + len(shown)], "the screen and the saved order differ"
    assert page.evaluate(GAPS) == []
    return place


def check_scroll(page):
    for step in (0, 0.13, 0.5, 1, 0.31, 0):
        scroll_to(page, step)
        assert page.evaluate(GAPS) == [], f"empty space at {step}"
        assert 0 < rows(page).count() < MAX_ROWS, rows(page).count()
    print("ok scroll: few rows and no gaps")


def check_near(page):
    before = saved(page)
    x, y = grip(page, 1)
    target = grip(page, 4)[1]
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y + 8)
    page.mouse.move(x, target, steps=8)
    page.wait_for_timeout(200)
    page.mouse.up()
    assert check_move(page, before, 1) == 4
    print("ok near: the song lands three places below")


def drag_far(page, number, edge, press, move, release):
    before = saved(page)
    x, y = grip(page, number)
    start = scroll_top(page)
    press(x, y)
    move(x, edge)
    for _ in range(80):
        page.wait_for_timeout(50)
        assert row(page, number).count() == 1, "the dragged song is no longer drawn"
        assert rows(page).count() < MAX_ROWS
        if abs(scroll_top(page) - start) > 3000:
            break
    assert abs(scroll_top(page) - start) > 3000, "the list did not scroll by itself"
    box = row(page, number).bounding_box()
    assert abs(box["y"] + box["height"] / 2 - edge) < 60, "the song is not under the finger"
    move(x, PHONE["height"] / 2)
    page.wait_for_timeout(400)
    release()
    moved = abs(check_move(page, before, number) - before.index(number))
    assert moved > 40, moved
    return moved


def check_far_mouse(page):
    scroll_to(page, 0.5)
    number = int(re.search(r"Song (\d+)", rows(page).nth(20).inner_text())[1])
    row(page, number).scroll_into_view_if_needed()

    def press(x, y):
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x, y - 8)

    moved = drag_far(
        page, number, 60, press, lambda x, y: page.mouse.move(x, y, steps=6), page.mouse.up
    )
    print(f"ok far up with the mouse: {moved} places")


def check_far_finger(page):
    scroll_to(page, 0)
    finger = Finger(page)

    def press(x, y):
        finger.down(x, y)
        page.wait_for_timeout(250)

    def move(x, y):
        start = finger.y
        for step in range(1, 7):
            finger.y = start + (y - start) * step / 6
            finger.send("touchMove", [{"x": x, "y": finger.y}])

    moved = drag_far(page, 2, PHONE["height"] - 100, press, move, finger.up)
    print(f"ok far down with the finger: {moved} places")


def check_keyboard(page):
    scroll_to(page, 0)
    before = saved(page)
    row(page, 0).locator(".drag-handle").focus()
    page.keyboard.press("Space")
    expect(row(page, 0)).to_have_class(re.compile("dragging"))
    page.wait_for_timeout(100)
    for _ in range(30):
        page.keyboard.press("ArrowDown")
        page.wait_for_timeout(90)
    page.wait_for_timeout(400)
    page.keyboard.press("Space")
    place = check_move(page, before, 0)
    assert place >= 25, place
    print(f"ok keyboard: 30 arrows move it {place} places")


def check_cancel(page):
    scroll_to(page, 0)
    before = saved(page)
    number = before[2]
    x, y = grip(page, number)
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y + 200, steps=5)
    page.keyboard.press("Escape")
    page.mouse.up()
    page.wait_for_timeout(400)
    assert saved(page) == before
    expect(page.locator(".sortable-row.dragging")).to_have_count(0)
    print("ok cancel: Escape leaves the order as it was")


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=CHROME, headless=True)
        context = browser.new_context(
            viewport=PHONE, has_touch=True, is_mobile=True, locale="es-ES", service_workers="block"
        )
        context.add_init_script(INIT_SCRIPT)
        context.route("**/*", Network().handle)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(BASE + "/")
        set_up_phone_library(page)
        page.evaluate(SEED, SONGS)
        page.evaluate(SEED_PLAYLIST, [PLAYLIST, SONGS])
        open_reorder(page)
        check_scroll(page)
        check_near(page)
        check_far_mouse(page)
        check_far_finger(page)
        check_keyboard(page)
        check_cancel(page)
        assert not errors, errors
        browser.close()
    print("ALL OK")


if __name__ == "__main__":
    main()
