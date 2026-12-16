"""v0.14: taking a playlist out to Spotify or YouTube Music, and the notice for 100-song playlists.

Without arguments it needs the fakenative build (see README.md): playlist menu, export sheet,
"Open in YouTube" links, the notice with its two ways and the guide. With --web it needs the normal
build: the CSV download and the web wording of the guide. Nothing leaves the machine: the helpers
of v9_095.py abort every outside request and links are only read, never followed. SHOTS overrides
the screenshot folder.
"""

import csv
import io
import os
import re
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from v9_095 import BASE, CHROME, HERE, PHONE, Network
from v9_095 import open_tab, set_up_phone_library, share

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots14")
PUBLIC_LINK = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x"
TUNEMYMUSIC = "https://www.tunemymusic.com/"
WATCH = "https://www.youtube.com/watch_videos?video_ids="
GUIDE_SLIDES = 5

# The consent sheet would otherwise open by itself and cover the screen.
INIT_SCRIPT = """localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'));"""

# Lets the test decide how many songs the fake Spotify playlist has.
FAKE_TRACKS = re.compile(r"trackList:\[")


def song(track_id, title, artist, video=None, kind="music"):
    return {
        "id": track_id,
        "title": title,
        "artist": artist,
        "album": "",
        "durationMs": 201000,
        "sizeBytes": 1000,
        "bitrateKbps": None,
        "hasCover": False,
        "kind": kind,
        "source": "youtube" if video else "file",
        "sourceRef": video,
        "likedAt": None,
        "createdAt": 1700000000000,
        "locations": {},
        "mime": "audio/webm",
    }


MIXED = [
    song("t-one", "Lau teilatu (Official Video)", "Itoiz - Topic", "song0000001"),
    song("t-two", "Sarri, Sarri", "Kortatu", "song0000002"),
    song("t-three", 'Txoria txori, "en directo", con un título larguísimo', "Mikel Laboa", "song0000003"),
    song("t-file", "Grabación del ensayo", "Los del local"),
    song("t-podcast", "Episodio 12: hablamos de casi todo", "La Radio", kind="podcast"),
    song("t-blank", "   ", "Nadie"),
]
LONG = [song(f"t-long-{n}", f"Canción {n}", "Banda", f"long{n:07d}") for n in range(60)]
ONLY_PODCAST = [song("t-pod-2", "Episodio 13", "La Radio", kind="podcast")]
EXPECTED_ROWS = [
    ["Track Name", "Artist Name(s)", "Album Name", "Duration (ms)"],
    ["Lau teilatu", "Itoiz", "", "201000"],
    ["Sarri, Sarri", "Kortatu", "", "201000"],
    ['Txoria txori, "en directo", con un título larguísimo', "Mikel Laboa", "", "201000"],
    ["Grabación del ensayo", "Los del local", "", "201000"],
]

SEED_SCRIPT = """(playlists) => new Promise((resolve, reject) => {
  const open = indexedDB.open('aske');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction(['tracks', 'playlists'], 'readwrite');
    for (const { id, name, tracks, extraIds } of playlists) {
      tracks.forEach((track) => tx.objectStore('tracks').put(track));
      const trackIds = tracks.map((track) => track.id).concat(extraIds);
      tx.objectStore('playlists').put(
        { id, name, description: '', trackIds, createdAt: 1, updatedAt: 1 });
    }
    tx.oncomplete = () => { open.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
})"""


def seed(page):
    playlists = [
        {"id": "p-mixed", "name": "Verano: la buena", "tracks": MIXED, "extraIds": ["t-gone"]},
        {"id": "p-long", "name": "Para conducir", "tracks": LONG, "extraIds": []},
        {"id": "p-podcast", "name": "Solo podcasts", "tracks": ONLY_PODCAST, "extraIds": []},
    ]
    page.evaluate(SEED_SCRIPT, playlists)


def shot(page, name):
    # Lets sheet transitions settle, so the picture shows the final screen.
    page.wait_for_timeout(600)
    hide_toasts = ".toasts { display: none !important; }"
    page.screenshot(path=os.path.join(OUT, f"{name}.png"), style=hide_toasts)


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def assert_no_overflow(locator):
    overflow = locator.evaluate("e => e.scrollWidth - e.clientWidth")
    assert overflow <= 1, f"horizontal overflow of {overflow}px"


def open_menu(page, playlist_id):
    page.goto(f"{BASE}/playlist/{playlist_id}")
    page.locator('.icon-btn[title="Más opciones"]').click()


def open_export(page, playlist_id):
    open_menu(page, playlist_id)
    page.get_by_role("button", name="Pasar a Spotify o YouTube Music").click()
    sheet = page.locator(".exp-sheet")
    expect(sheet).to_be_visible()
    return sheet


def check_menu(page):
    open_menu(page, "p-mixed")
    expect(page.get_by_role("button", name="Pasar a Spotify o YouTube Music")).to_be_visible()
    shot(page, "01-menu-playlist")


def check_export_summary(page):
    sheet = open_export(page, "p-mixed")
    expect(sheet).to_contain_text("Se pasan 4 de 7 canciones")
    expect(sheet).to_contain_text("1 ya no está en tu biblioteca")
    rows = sheet.locator(".exp-excluded li")
    expect(rows).to_have_count(2)
    for index in range(rows.count()):
        expect(rows.nth(index).locator("img, .gen-art").first).to_be_attached()
    assert_no_overflow(sheet)
    shot(page, "02-hoja-exportar")
    link = sheet.get_by_role("link", name="Abrir en YouTube")
    expect(link).to_have_attribute("href", WATCH + "song0000001,song0000002,song0000003")
    expect(sheet).to_contain_text("1 canción no se puede abrir así")
    return sheet


def check_saved_file(page, sheet, destination, picture):
    before = page.evaluate("() => (window.__savedFiles || []).length")
    sheet.locator(".exp-destination", has_text=f"A {destination}").click()
    expect(sheet).to_contain_text("Ya solo quedan 3 pasos")
    expect(sheet).to_contain_text(f"Elige {destination} e inicia sesión")
    saved = page.evaluate("() => window.__savedFiles")
    assert len(saved) == before + 1, saved
    assert saved[-1]["fileName"] == "Verano la buena.csv", saved[-1]
    assert list(csv.reader(io.StringIO(saved[-1]["text"]))) == EXPECTED_ROWS, saved[-1]
    link = sheet.get_by_role("link", name="Abrir TuneMyMusic")
    expect(link).to_have_attribute("href", TUNEMYMUSIC)
    assert_no_overflow(sheet)
    shot(page, picture)
    page.keyboard.press("Escape")
    expect(sheet).to_have_count(0)


def check_export(page):
    check_menu(page)
    sheet = check_export_summary(page)
    check_saved_file(page, sheet, "Spotify", "03-pasos-spotify")
    sheet = open_export(page, "p-mixed")
    check_saved_file(page, sheet, "YouTube Music", "04-pasos-youtube-music")
    print("ok export: summary, CSV for both destinations, TuneMyMusic link")


def check_export_edges(page):
    sheet = open_export(page, "p-long")
    links = sheet.locator("a.exp-open")
    expect(links).to_have_count(2)
    expect(links.first).to_have_text("Canciones 1–50")
    expect(links.last).to_have_text("Canciones 51–60")
    for index, size in enumerate((50, 10)):
        href = links.nth(index).get_attribute("href")
        assert href.startswith(WATCH) and len(href[len(WATCH):].split(",")) == size, href
    shot(page, "05-hoja-youtube-por-tramos")
    sheet = open_export(page, "p-podcast")
    expect(sheet).to_contain_text("no hay canciones que se puedan pasar")
    for index in range(2):
        expect(sheet.locator(".exp-destination").nth(index)).to_be_disabled()
    expect(sheet.locator("a.exp-open")).to_have_count(0)
    shot(page, "06-hoja-nada-que-pasar")
    page.keyboard.press("Escape")
    print("ok export: YouTube links in blocks of 50, nothing to move")


def walk_guide(page, prefix):
    guide = page.locator(".sp-guide")
    expect(guide).to_contain_text("Cómo traer una playlist de más de 100 canciones")
    link = guide.locator("a.btn")
    expect(link).to_have_attribute("href", TUNEMYMUSIC)
    for number in range(1, GUIDE_SLIDES + 1):
        expect(guide).to_contain_text(f"{number}")
        assert_no_overflow(guide)
        shot(page, f"{prefix}-guia-paso-{number}")
        if number < GUIDE_SLIDES:
            guide.locator(".sp-guide-actions .btn.primary").click()


def check_truncated(page):
    open_tab(page, "Descargar")
    page.evaluate(
        """() => { window.__fakeTracks = Array.from({ length: 100 }, (_, n) => ({
          uri: 'spotify:track:' + String(n + 1).padStart(22, '0'),
          title: 'Canción ' + (n + 1), subtitle: 'Banda', duration: 200000 })); }"""
    )
    share(page, PUBLIC_LINK)
    notice = page.locator(".imp-trunc")
    expect(notice).to_contain_text("con el enlace llegan 100 como mucho")
    shot(page, "07-aviso-100-plegado")
    notice.get_by_role("button", name="Cómo traerlas todas").click()
    options = notice.locator(".imp-option")
    expect(options).to_have_count(2)
    expect(options.first).to_contain_text("Recomendado")
    assert_no_overflow(notice)
    shot(page, "08-aviso-100-desplegado")
    download = button(page, "Descargar 100 canciones")
    download.scroll_into_view_if_needed()
    expect(download).to_be_in_viewport(ratio=1)
    shot(page, "09-aviso-100-desplegado-al-final")
    options.first.scroll_into_view_if_needed()
    options.first.click()
    expect(page.locator(".sp-guide")).to_be_visible()
    url = urlsplit(page.url)
    assert (url.path, url.query) == ("/spotify", "guide=viaYtMusic"), page.url
    walk_guide(page, "10")
    print("ok truncated: notice, two ways, guide with its five steps")


def check_more_options(page):
    page.goto(BASE + "/download")
    intro = page.locator(".dl-intro .icon-btn")
    if intro.count():
        intro.click()
    page.locator(".dlh-other-apps").click()
    sheet = page.locator(".imp-sheet")
    sheet.locator(".imp-more-link").click()
    expect(sheet).to_contain_text("Más de 100 canciones")
    expect(sheet).to_contain_text("Pasándola por YouTube Music")
    assert_no_overflow(sheet)
    shot(page, "11-mas-opciones")
    sheet.locator(".imp-option", has_text="Más de 100 canciones").click()
    expect(page.locator(".sp-guide")).to_contain_text("más de 100 canciones")
    print("ok more options: the new row leads to the guide")


def patch_fake_spotify(found):
    def handle(route):
        response = route.fetch()
        code, count = FAKE_TRACKS.subn("trackList:window.__fakeTracks||[", response.text())
        found.append(count)
        route.fulfill(response=response, body=code)

    return handle


def new_page(browser, errors, outside):
    context = browser.new_context(
        viewport=PHONE,
        device_scale_factor=2,
        has_touch=True,
        is_mobile=True,
        locale="es-ES",
        service_workers="block",
        accept_downloads=True,
    )
    context.add_init_script(INIT_SCRIPT)
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", Network().handle)

    def watch(request):
        host = urlsplit(request.url).hostname or ""
        if host.endswith(("tunemymusic.com", "youtube.com")):
            outside.append(request.url)

    context.on("request", watch)
    return context, page


def run_phone(browser, errors, outside):
    context, page = new_page(browser, errors, outside)
    found = []
    page.route("**/assets/*.js", patch_fake_spotify(found))
    page.goto(BASE + "/")
    set_up_phone_library(page)
    assert sum(found), "fake Spotify trackList not found: is this the fakenative build?"
    seed(page)
    check_export(page)
    check_export_edges(page)
    page.goto(BASE + "/download")
    check_truncated(page)
    check_more_options(page)
    context.close()


def check_web_download(page):
    sheet = open_export(page, "p-mixed")
    shot(page, "12-web-hoja-exportar")
    with page.expect_download() as info:
        sheet.locator(".exp-destination", has_text="A Spotify").click()
    download = info.value
    assert download.suggested_filename == "Verano la buena.csv", download.suggested_filename
    with open(download.path(), encoding="utf-8-sig", newline="") as f:
        assert list(csv.reader(f)) == EXPECTED_ROWS
    expect(sheet).to_contain_text("Se ha descargado «Verano la buena.csv».")
    shot(page, "13-web-pasos")
    print("ok web: the export sheet downloads the CSV")


def run_web(browser, errors, outside):
    context, page = new_page(browser, errors, outside)
    page.goto(BASE + "/")
    button(page, "Saltar").click()
    page.locator(".setup-option").nth(0).locator("button.btn").click()
    page.wait_for_selector(".tabbar")
    seed(page)
    check_web_download(page)
    page.goto(BASE + "/spotify?guide=viaYtMusic")
    walk_guide(page, "14-web")
    expect(page.locator(".sp-guide")).to_contain_text("Pública")
    context.close()
    print("ok web: guide with the web wording")


def main():
    os.makedirs(OUT, exist_ok=True)
    errors, outside = [], []
    run = run_web if "--web" in sys.argv else run_phone
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=CHROME, headless=True)
        try:
            run(browser, errors, outside)
        finally:
            browser.close()
    assert not errors, errors
    assert not outside, outside
    print("ALL OK")


if __name__ == "__main__":
    main()
