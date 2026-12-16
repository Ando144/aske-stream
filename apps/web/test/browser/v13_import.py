"""v0.13: the new Download screen and bringing playlists over by sharing them.

Without arguments it needs the fakenative build (see README.md): Download screen, "bring your music"
sheet, shared Spotify playlists and the welcome link. With --web it needs the normal build: the
paste field of the same sheet. Nothing leaves the machine: the helpers of v9_095.py answer the Hub,
the pictures and the test song. SHOTS overrides the screenshot folder.
"""

import os
import re
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import jobs, open_tab, search, set_up_phone_library, share, wait_downloads, wait_for

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots13")
PUBLIC_LINK = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x"
PRIVATE_LINK = "https://open.spotify.com/playlist/0000000000000000000000"
YOUTUBE_LINK = "https://youtu.be/abc123def45"
# Songs of this playlist download slowly in the fake, so the queue stays on screen for a while.
SLOW_PLAYLIST = "https://www.youtube.com/playlist?list=PLRESUME0001"

# The fake search answers at once. A gate at its start lets the test look at the searching card.
FAKE_SEARCH = re.compile(r"(async function [\w$]+\([^)]*\)\{)([\w$]+\(`search )")
GATE_SCRIPT = """
  window.__searchGate = () => window.__gate;
  window.__holdSearch = () => {
    window.__gate = new Promise((resolve) => { window.__releaseSearch = resolve; });
  };
  window.__visited = [];
  const push = history.pushState.bind(history);
  history.pushState = (state, title, url) => {
    window.__visited.push(String(url));
    push(state, title, url);
  };
"""


class GatedSearch:
    """Makes the fake searchOnPhone wait while window.__holdSearch() is in effect."""

    def __init__(self):
        self.patched = False

    def handle(self, route):
        response = route.fetch()
        code, found = FAKE_SEARCH.subn(r"\1await window.__searchGate();\2", response.text())
        self.patched = self.patched or found > 0
        route.fulfill(response=response, body=code)


def shot(page, name):
    # Lets sheet transitions settle, so the picture shows the final screen.
    page.wait_for_timeout(500)
    # Toasts come and go on their own and would cover what the picture is about.
    hide_toasts = ".toasts { display: none !important; }"
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=hide_toasts)


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def expect_pictures(rows):
    expect(rows.first).to_be_visible()
    for index in range(rows.count()):
        expect(rows.nth(index).locator("img, .gen-art").first).to_be_attached()


def open_help_sheet(page):
    page.locator(".dlh-other-apps").click()
    sheet = page.locator(".imp-sheet")
    expect(sheet).to_be_visible()
    return sheet


def check_download_screen(page):
    search(page, "itoiz")
    for index in (0, 1):
        page.locator(".dl-result").nth(index).locator("button").click()
    wait_downloads(page, ["song0000001", "song0000002"])
    page.fill(".dl-search input", SLOW_PLAYLIST)
    page.locator(".dl-link .btn.primary").click()
    page.locator(".dl-sheet .btn.primary").click()
    # Leaving and coming back drops the search results, so the home screen is in the picture.
    open_tab(page, "Biblioteca")
    open_tab(page, "Descargar")
    expect(page.get_by_text(re.compile(r"^Descargando \d canci"))).to_be_visible()
    expect_pictures(page.locator(".dlh-card:has(.dlh-art)"))
    expect(page.get_by_text("Recién llegadas")).to_be_visible()
    shot(page, "01-descargar")
    page.locator(".dlh-col").get_by_role("button", name="Ver").click()
    sheet = page.get_by_role("dialog", name="Tus descargas")
    expect_pictures(sheet.locator(".dl-job"))
    shot(page, "09-cola-completa")
    page.keyboard.press("Escape")
    expect(sheet).to_have_count(0)
    wait_downloads(page, [f"resume00000{n}" for n in (1, 2, 3)])
    print("ok Download: active card, recent arrivals and the full queue")


def check_help_sheet(page):
    sheet = open_help_sheet(page)
    expect(sheet).to_contain_text("Trae tu música compartiéndola")
    expect(sheet.locator("input")).to_have_count(0)
    shot(page, "02-hoja")
    sheet.locator(".imp-more-link").click()
    expect(sheet).to_contain_text("Pegar el enlace de una playlist")
    expect(sheet).to_contain_text("Mi playlist es privada")
    shot(page, "03-mas-opciones")
    page.keyboard.press("Escape")
    expect(sheet).to_have_count(0)
    print("ok sheet: three steps and more options")


def check_pick(page):
    share(page, PUBLIC_LINK)
    rows = page.locator(".dl-pick-row")
    expect(rows).to_have_count(3)
    expect_pictures(rows)
    assert urlsplit(page.url).path == "/download", page.url
    shot(page, "04-spotify-lista")
    rows.filter(has_text="Nothing Song").locator("input").uncheck()
    page.evaluate("() => window.__holdSearch()")
    button(page, "Descargar 2 canciones").click()
    expect(rows).to_have_count(0)
    expect(page.get_by_text(re.compile(r"^Buscando en YouTube · \d de 2$"))).to_be_visible()
    expect_pictures(page.locator(".imp-card"))
    shot(page, "05-tarjeta-buscando")
    page.evaluate("() => window.__releaseSearch()")
    visited = page.evaluate("() => window.__visited")
    assert not [u for u in visited if urlsplit(u).path == "/spotify"], visited
    print("ok share: song list in place, search shown as a card")


def check_review(page):
    expect(page.get_by_text("Tenemos dudas con 1 canción")).to_be_visible()
    button(page, "Elegir").click()
    expect(page.get_by_text("Duda 1 de 1", exact=True)).to_be_visible()
    rows = page.locator(".sp-run-list > li")
    expect_pictures(rows)
    shot(page, "06-dudas")
    rows.first.get_by_role("button", name="Esta", exact=True).click()
    button(page, "Traer mis canciones").click()
    print("ok review: the doubtful song is chosen from the card")


def check_result(page):
    card = page.locator(".imp-card")
    expect(card).to_contain_text("Lista: 2 canciones")
    sheet = page.locator(".dl-sheet")
    if sheet.count():
        page.keyboard.press("Escape")
    expect(sheet).to_have_count(0)
    card.get_by_role("button", name="Ver", exact=True).click()
    expect(sheet).to_contain_text("Tu playlist está lista")
    wait_downloads(page, ["sure0000001"])

    def chosen_downloaded():
        done = [j["videoId"] for j in jobs(page) if j["status"] == "done"]
        return any(video.startswith("doubt") for video in done)

    wait_for(page, chosen_downloaded, "the chosen doubtful song")
    shot(page, "07-lista")
    page.keyboard.press("Escape")
    expect(sheet).to_have_count(0)
    print("ok result: ready card opens the result")


def check_settings(page):
    button(page, "Ajustes del descargador").click()
    sheet = page.get_by_role("dialog", name="Dónde y cómo se descarga")
    expect(sheet).to_be_visible()
    shot(page, "08-ajustes-descargador")
    page.keyboard.press("Escape")
    expect(sheet).to_have_count(0)
    print("ok settings: where and how songs are downloaded")


def check_private(page):
    share(page, PRIVATE_LINK)
    expect(page.get_by_text("No hemos encontrado esa playlist.")).to_be_visible()
    expect(button(page, "Enséñame a hacerla pública")).to_be_visible()
    assert urlsplit(page.url).path == "/download", page.url
    shot(page, "10-privada-error")
    button(page, "Cancelar").click()
    print("ok private: clear error with a way to the guide")


def check_already_imported(page):
    share(page, PUBLIC_LINK)
    expect(page.get_by_text("Ya tienes esta playlist")).to_be_visible()
    shot(page, "10b-ya-la-tienes")
    button(page, "Traer solo las nuevas").click()
    # The unchecked song was skipped on purpose, so it does not come back as new.
    expect(page.get_by_text("No hay canciones nuevas: ya tienes todas.")).to_be_visible()
    page.locator(".dl-sheet").get_by_text("Cerrar", exact=True).click()
    expect(page.locator(".dl-sheet")).to_have_count(0)
    print("ok already imported: only the new songs would come, and there are none")


def new_page(browser, errors):
    context = browser.new_context(
        viewport=PHONE,
        device_scale_factor=2,
        has_touch=True,
        is_mobile=True,
        locale="es-ES",
        service_workers="block",
    )
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", Network().handle)
    # The statistics question opens by itself after the first downloads and covers the screen.
    decline = button(page, "No, gracias")
    page.add_locator_handler(decline, lambda: decline.click())
    return context, page


def run_phone(browser, errors):
    context, page = new_page(browser, errors)
    gate = GatedSearch()
    page.route("**/assets/*.js", gate.handle)
    page.add_init_script(GATE_SCRIPT)
    page.goto(BASE + "/")
    assert gate.patched, "fake searchOnPhone not found: is this the fakenative build?"
    set_up_phone_library(page)
    check_download_screen(page)
    check_help_sheet(page)
    check_pick(page)
    check_review(page)
    check_result(page)
    check_settings(page)
    check_private(page)
    check_already_imported(page)
    context.close()


def run_welcome(browser, errors):
    context, page = new_page(browser, errors)
    page.goto(BASE + "/")
    for _ in range(3):
        button(page, "Siguiente").click()
    # The logos inside the button are part of its accessible name.
    link = page.get_by_role("button", name="Traer mis playlists")
    expect(link).to_be_visible()
    shot(page, "13-bienvenida")
    link.click()
    page.locator(".setup-option").nth(0).locator("button.btn").click()
    expect(page.locator(".imp-sheet")).to_be_visible()
    context.close()
    print("ok welcome: the link leads to the sheet once the library is set up")


def run_web(browser, errors):
    context, page = new_page(browser, errors)
    page.goto(BASE + "/")
    button(page, "Saltar").click()
    page.locator(".setup-option").nth(0).locator("button.btn").click()
    page.wait_for_selector(".tabbar")
    page.locator('.tabbar a[href="/download"], .tabbar .tab', has_text="Descargar").click()
    intro = page.locator(".dl-intro .icon-btn")
    if intro.count():
        intro.click()
    sheet = open_help_sheet(page)
    field = sheet.get_by_label("Enlace de la playlist o la canción")
    expect(field).to_be_visible()
    shot(page, "11-web-hoja")
    field.fill(YOUTUBE_LINK)
    sheet.get_by_role("button", name="Traer", exact=True).click()
    expect(sheet).to_have_count(0)
    expect(page.locator(".dl-search input")).to_have_value(YOUTUBE_LINK)
    shot(page, "12-web-youtube")
    context.close()
    print("ok web: paste field in the sheet, a YouTube link fills the search box")


def main():
    os.makedirs(OUT, exist_ok=True)
    errors = []
    runs = [run_web] if "--web" in sys.argv else [run_phone, run_welcome]
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--autoplay-policy=no-user-gesture-required"],
        )
        try:
            for run in runs:
                run(browser, errors)
        finally:
            browser.close()
    assert not errors, errors
    print("ALL OK")


if __name__ == "__main__":
    main()
