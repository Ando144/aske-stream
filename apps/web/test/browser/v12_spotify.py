"""v0.12.0: bringing a playlist from Spotify, on a phone-sized screen.

Needs the fakenative build (see README.md). The fake Spotify has one public playlist with a sure,
a doubtful and a missing song, and one private id. Nothing leaves the machine: the helpers of
v9_095.py answer the Hub, the pictures and the test song. SHOTS overrides the screenshot folder.
"""

import os
import re
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import open_tab, set_up_phone_library, wait_downloads, wait_for

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots12")
PUBLIC_LINK = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x"
PRIVATE_LINK = "https://open.spotify.com/playlist/0000000000000000000000"

# The fake search answers at once. A gate at its start lets the test look at the progress screen.
FAKE_SEARCH = re.compile(r"(async function [\w$]+\([^)]*\)\{)([\w$]+\(`search )")
GATE_SCRIPT = """
  let open;
  const gate = new Promise((resolve) => { open = resolve; });
  window.__searchGate = () => gate;
  window.__releaseSearch = () => open();
  window.__visited = [];
  const push = history.pushState.bind(history);
  history.pushState = (state, title, url) => {
    window.__visited.push(String(url));
    push(state, title, url);
  };
"""


class GatedSearch:
    """Makes the fake searchOnPhone wait for window.__releaseSearch()."""

    def __init__(self):
        self.patched = False

    def handle(self, route):
        response = route.fetch()
        code, found = FAKE_SEARCH.subn(r"\1await window.__searchGate();\2", response.text())
        self.patched = self.patched or found > 0
        route.fulfill(response=response, body=code)


def shot(page, name):
    # Lets sheet and step transitions settle, so the picture shows the final screen.
    page.wait_for_timeout(400)
    page.screenshot(path=os.path.join(OUT, f"{name}.png"))


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def expect_step(page, number):
    expect(page.get_by_text(f"Paso {number} de 6", exact=True)).to_be_visible()


def native_calls(page):
    return page.evaluate("() => window.__fakeNative.calls")


def open_from_download(page):
    open_tab(page, "Descargar")
    page.get_by_text("¿Vienes de Spotify?").click()
    wait_for(page, lambda: urlsplit(page.url).path == "/spotify", "the Spotify assistant")


def paste_link(page, link):
    button(page, "Tengo el enlace de la playlist").click()
    expect_step(page, 2)
    page.get_by_label("Enlaces de tus playlists").fill(link)
    button(page, "Continuar").click()


def check_entry(page):
    open_from_download(page)
    expect_step(page, 1)
    expect(page.get_by_text("¿Cómo quieres traerla?")).to_be_visible()
    shot(page, "02-start")
    print("ok 1. Download: the Spotify card opens the assistant")


def check_link(page):
    paste_link(page, PUBLIC_LINK)
    expect_step(page, 3)
    row = page.locator(".sp-step-list li", has_text="Test Spotify")
    expect(row).to_contain_text("3 canciones")
    expect(row.locator(".gen-art")).to_have_count(1)
    shot(page, "03-check")
    print("ok 2. link: the playlist is read, with its picture and song count")


def check_progress(page):
    button(page, "Traer estas canciones").click()
    expect_step(page, 4)
    expect(page.get_by_text(re.compile(r"^Buscando \d de 3$"))).to_be_visible()
    expect(page.get_by_text("Puedes usar el resto de la app.")).to_be_visible()
    expect(button(page, "Cancelar")).to_be_visible()
    shot(page, "04-progress")
    page.evaluate("() => window.__releaseSearch()")
    print("ok 3-4. start: progress with how much is left")


def check_review(page):
    expect_step(page, 5)
    expect(page.get_by_text("Duda 1 de 1", exact=True)).to_be_visible()
    expect(page.get_by_text("Doubt Song", exact=True)).to_be_visible()
    rows = page.locator(".sp-run-list > li")
    expect(rows.first).to_be_visible()
    for index in range(rows.count()):
        expect(rows.nth(index).locator("img, .gen-art")).to_have_count(1)
    expect(button(page, "No lo sé, sáltala")).to_be_visible()
    shot(page, "05-review")
    rows.first.get_by_role("button", name=re.compile(r"^Escuchar ")).click()
    heard = lambda: any(c.startswith("audioUrl doubt") for c in native_calls(page))
    wait_for(page, heard, "the preview of a candidate")
    expect(page.get_by_text("Esta no podemos ponerla aquí.")).to_have_count(0)
    calls = native_calls(page)
    chosen = next(c.split(" ")[1] for c in calls if c.startswith("audioUrl doubt"))
    rows.first.get_by_role("button", name="Esta", exact=True).click()
    expect(page.get_by_text("Has elegido 1 y te has saltado 0.")).to_be_visible()
    shot(page, "06-review-answered")
    button(page, "Traer mis canciones").click()
    print(f"ok 5. review: Doubt Song played and chosen ({chosen})")
    return chosen


def check_result(page, chosen):
    expect_step(page, 6)
    expect(page.get_by_text("Tu playlist está lista")).to_be_visible()
    expect(page.get_by_text("Hemos traído 2 canciones.")).to_be_visible()
    expect(page.get_by_text("1 canción no se ha encontrado")).to_be_visible()
    missing = page.locator(".sp-run-list li", has_text="Nothing Song")
    expect(missing.locator(".gen-art")).to_have_count(1)
    expect(button(page, "Escuchar la playlist")).to_be_visible()
    wait_downloads(page, ["sure0000001", chosen])
    shot(page, "07-result")
    missing.get_by_role("button", name="Buscar a mano").click()
    expect(page.locator(".dl-search input")).to_have_value("Nobody Nothing Song")
    visited = [urlsplit(u) for u in page.evaluate("() => window.__visited")]
    searches = [parse_qs(u.query).get("q") for u in visited if u.path == "/download"]
    assert ["Nobody Nothing Song"] in searches, visited
    searched = lambda: any(
        c == "search songs Nobody Nothing Song" for c in native_calls(page)
    )
    wait_for(page, searched, "the search by hand")
    shot(page, "08-search-by-hand")
    print("ok 6. result: Nothing Song is missing and 'Buscar a mano' searches it")


def check_private(page):
    open_from_download(page)
    button(page, "Traer otra playlist").click()
    expect_step(page, 1)
    paste_link(page, PRIVATE_LINK)
    expect(page.get_by_text("No hemos encontrado esa playlist.")).to_be_visible()
    fix = button(page, "Enséñame a hacerla pública")
    fix.scroll_into_view_if_needed()
    shot(page, "09-private-error")
    fix.click()
    expect(button(page, "Siguiente")).to_be_visible()
    shot(page, "10-private-guide")
    print("ok 7. private link: clear error with a button to the guide")


def run(browser):
    context = browser.new_context(
        viewport=PHONE,
        has_touch=True,
        is_mobile=True,
        locale="es-ES",
        service_workers="block",
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", Network().handle)
    gate = GatedSearch()
    page.route("**/assets/*.js", gate.handle)
    page.add_init_script(GATE_SCRIPT)
    # The statistics question opens by itself after the first downloads and covers the screen.
    decline = button(page, "No, gracias")
    page.add_locator_handler(decline, lambda: decline.click())
    page.goto(BASE + "/")
    assert gate.patched, "fake searchOnPhone not found: is this the fakenative build?"
    set_up_phone_library(page)
    shot(page, "01-download-card")
    check_entry(page)
    check_link(page)
    check_progress(page)
    check_result(page, check_review(page))
    check_private(page)
    assert not errors, errors
    context.close()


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
