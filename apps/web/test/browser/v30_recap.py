"""The Recap with charts, the monthly poster and the yearly stories (v0.27.0).

Charts with a year of music that must add up to what was put in, four kinds of poster, the stories
complete, partial and almost empty, 31 December against 1 January, the music of before that carries
on after closing, reduced motion and the pictures of 1080 x 1920. None of it may ask the Hub for
anything. The new screens are also looked at in es, en and eu at 360 px with large text; what is
drawn on a canvas has to be looked at by eye in the screenshots.

Needs the fakenative build (see README.md). Nothing leaves the machine. SHOTS overrides the
screenshot folder. The checks can run on their own: `python v30_recap.py charts posters`.
"""

import base64
import os
import random
import struct
from datetime import datetime, timedelta
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from playwright.sync_api import expect

from v9_095 import HERE, player, wait_downloads, wait_for
from v29_settings_notices import (
    ALL, ENLARGE, LANGUAGES, LARGE, NARROW, SHRINK, Look, Web, card, go, home,
    init_script, msg, new_context, new_page, onboard, path_of, play_record, run_checks, seed,
    set_language, shot,
)

OUT = os.environ.get("SHOTS") or os.path.join(HERE, "shots", "shots30")
# With its summer time, as the browser has it.
MADRID = ZoneInfo("Europe/Madrid")
NOW = datetime(2026, 12, 5, 12, 0, tzinfo=MADRID)
JANUARY = datetime(2027, 1, 5, 12, 0, tzinfo=MADRID)
SIZE = (1080, 1920)
SCENES = [
    "intro", "minutes", "artist", "songs", "clock", "streak", "discoveries", "personality", "summary",
]
ARTISTS = [
    "Izaro", "Itoiz", "Berri Txarrak", "Rosalía", "Zea Mays", "Ken Zazpi", "Bad Bunny", "Gatibu",
    "Vetusta Morla", "Huntza", "Amaral", "Extremoduro", "Sigur Rós", "La Oreja de Van Gogh",
]
SONGS = ["song0000001", "song0000002", "song0000003"]
# Remembers the elements that sound: the player first, then the one of the stories.
MEDIA = """
window.__media = [];
const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  if (!window.__media.includes(this)) window.__media.push(this);
  return play.apply(this, arguments);
};
"""


# ---------------- Music listened to ----------------


def year_of_music(year, until, first=1):
    """Every day from 1 `first`: evenings mostly, the first artists more than the last ones."""
    dice = random.Random(year)
    day = datetime(year, first, 1, tzinfo=MADRID)
    rows = []
    while day < min(until, datetime(year + 1, 1, 1, tzinfo=MADRID)):
        for _ in range(dice.choice([0, 2, 4, 6, 8])):
            hour = dice.choice([8, 9, 17, 18, 19, 20, 21, 21, 22, 23])
            artist = min(int(dice.expovariate(0.35)), len(ARTISTS) - 1)
            song = dice.randint(1, 4)
            when = day.replace(hour=hour, minute=dice.randint(0, 59))
            if when < until:
                rows.append(play_record(
                    f"{year}-{len(rows)}", when, f"Canción {song} de {ARTISTS[artist]}",
                    ARTISTS[artist], f"Disco {(song + 1) // 2} de {ARTISTS[artist]}",
                    dice.randint(90, 220), dice.random() < 0.1,
                ))
        day += timedelta(days=1)
    return rows


def before_that_year():
    """Two artists already known, which makes the rest of 2026 discoveries."""
    start = datetime(2025, 1, 1, 18, 0, tzinfo=MADRID)
    return [
        play_record(f"old-{i}", start + timedelta(days=i), "Canción 1 de Izaro", ARTISTS[i % 2])
        for i in range(300)
    ]


def minutes_of(rows, inside):
    """As the app rounds: the seconds of the period, once."""
    seconds = sum(
        r["listenedSec"] for r in rows
        if not r["skipped"] and inside(datetime.fromtimestamp(r["startedAt"] / 1000, MADRID))
    )
    return int(seconds / 60 + 0.5)


def duration(minutes):
    hours, rest = divmod(minutes, 60)
    if hours:
        return msg("insights.hoursMinutes", hours=hours, minutes=rest)
    return msg("insights.minutes", minutes=rest)


# ---------------- Helpers ----------------


def open_app(browser, rows, now=NOW, extra="", **options):
    net = Web()
    context = new_context(browser, net, init_script("on", extra), now, **options)
    page, errors = new_page(context)
    onboard(page)
    home(page)
    seed(page, "plays", rows)
    net.outside.clear()
    return context, page, errors, net


def finish(context, errors, net):
    context.close()
    assert not errors, errors
    asked = [
        f"{r.method} {r.url}" for r in net.outside
        if "/hub/" in urlsplit(r.url).path and not r.url.endswith("/health")
    ]
    assert not asked, f"the Hub was asked: {asked}"


def shared(page):
    """The last picture handed to the share menu, after checking that it is a PNG of the size."""
    picture = page.evaluate("() => (window.__sharedImages || []).at(-1)")
    data = base64.b64decode(picture["base64"])
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "not a PNG"
    assert struct.unpack(">II", data[16:24]) == SIZE, struct.unpack(">II", data[16:24])
    return picture["fileName"], data


def share_count(page):
    return page.evaluate("() => (window.__sharedImages || []).length")


def keep_picture(name, data):
    with open(os.path.join(OUT, f"{name}.png"), "wb") as file:
        file.write(data)


def chart(page, key):
    return page.locator(".bar-chart").filter(has=page.get_by_text(msg(key), exact=True).first)


# ---------------- Charts ----------------


def check_chart(page, key, expected):
    """The table for screen readers has every value; one bar per known value."""
    figure = chart(page, key)
    expect(figure).to_have_count(1)
    values = figure.locator("tbody td").all_text_contents()
    assert values == [duration(m) for m in expected], f"{key}: {values} {expected}"
    expect(figure.locator(".bar")).to_have_count(len(expected))
    best = expected.index(max(expected))
    figure.locator(".bar").nth(best).locator(".bar-hit").click()
    expect(figure.locator(".bar-readout")).to_contain_text(duration(expected[best]))
    page.keyboard.press("ArrowRight" if best == 0 else "ArrowLeft")
    near = expected[best + (1 if best == 0 else -1)]
    expect(figure.locator(".bar-readout")).to_contain_text(duration(near))


def check_ticks(page):
    """The names under the bars, with the large text, do not touch each other."""
    page.set_viewport_size(NARROW)
    page.evaluate(ENLARGE, LARGE)
    touching = page.evaluate("""() => [...document.querySelectorAll('.bar-chart')].flatMap((chart) => {
        const ticks = [...chart.querySelectorAll('.bar-tick')];
        const box = (tick) => tick.getBoundingClientRect();
        return ticks.slice(1).filter((tick, i) => box(tick).left < box(ticks[i]).right + 2)
            .map((tick) => tick.textContent);
    })""")
    page.evaluate(SHRINK)
    assert not touching, f"names that touch the one before: {touching}"


def run_charts(browser):
    rows = before_that_year() + year_of_music(2026, NOW)
    context, page, errors, net = open_app(browser, rows)
    go(page, "/recap?year=2026")
    expect(page.locator(".bar-chart")).to_have_count(3)
    check_chart(page, "insights.perMonth", [
        minutes_of(rows, lambda d, m=m: (d.year, d.month) == (2026, m)) for m in range(1, 13)
    ])
    check_chart(page, "insights.byHour", [
        minutes_of(rows, lambda d, h=h: d.year == 2026 and d.hour == h) for h in range(24)
    ])
    check_chart(page, "insights.byWeekday", [
        minutes_of(rows, lambda d, w=w: d.year == 2026 and d.weekday() == w) for w in range(7)
    ])
    tops = page.locator(".stat-top")
    songs = tops.filter(has=page.get_by_text(msg("stats.card.topTracks"), exact=True))
    expect(songs.locator("li")).to_have_count(5)
    songs.get_by_role("button", name=msg("insights.showMore")).click()
    expect(songs.locator("li")).to_have_count(25)
    songs.get_by_role("button", name=msg("insights.showLess")).click()
    expect(page.locator(".stat-top li > :first-child:not(img, svg, div)")).to_have_count(0)
    known = [a for a in ARTISTS if a not in ARTISTS[:2]]
    expect(page.get_by_text(msg("insights.newArtists", count=len(known)))).to_be_visible()
    expect(page.locator(".year-card")).to_contain_text(msg("stories.card.soon"))
    shot(page, OUT, "charts-year", full=True)
    go(page, "/recap?month=2026-12")
    # The days still to come have no bar: they are not zero.
    expect(chart(page, "insights.perDay").locator(".bar")).to_have_count(5)
    shot(page, OUT, "charts-month", full=True)
    page.emulate_media(color_scheme="dark")
    shot(page, OUT, "charts-month-dark", full=True)
    page.emulate_media(color_scheme="light")
    print("ok charts: they add up to the music put in, with touch and keyboard")
    look = Look(OUT)
    for language in LANGUAGES:
        set_language(page, language, "/recap?year=2026")
        expect(page.locator(".bar-chart")).to_have_count(3)
        look.large(page, f"{language}-charts-year")
        check_ticks(page)
    net.outside.clear()  # a reload may send what a normal start always sent
    finish(context, errors, net)
    look.check()
    print("ok charts: no cut texts in es, en and eu at 360 px with large text")


# ---------------- Poster ----------------

LONG = "Orquesta Sinfónica y Coro de la Radiotelevisión de Euskadi"
POSTERS = {
    "full": [(a, 14 - i) for i, a in enumerate(ARTISTS)],
    "long": [(LONG, 5), ("Supercalifragilisticoespialidoso", 4), ("Los Chikos del Maíz y amigos", 3)],
    "no-artist": [("", 4)],
    "one": [("U2", 1)],
}


def month_rows(artists):
    start = datetime(2026, 11, 2, 18, 0, tzinfo=MADRID)
    rows = []
    for artist, plays in artists:
        for i in range(plays):
            when = start + timedelta(days=len(rows) % 27)
            title = f"Canción de {artist}" if artist else "Grabación del ensayo del martes"
            rows.append(play_record(len(rows), when, title, artist))
    return rows


def open_poster(page):
    page.get_by_role("button", name=msg("insights.poster")).click()
    picture = page.locator(".poster-preview")
    expect(picture).to_be_visible()
    return picture


def check_poster(page, name, artists):
    home(page)
    seed(page, "plays", month_rows(artists))
    go(page, "/recap?month=2026-11")
    picture = open_poster(page)
    text = picture.get_attribute("alt")
    for artist, _ in artists[:8]:
        assert artist in text, text
    # What is shared is the picture on screen, byte by byte.
    before = share_count(page)
    page.get_by_role("button", name=msg("poster.share")).click()
    wait_for(page, lambda: share_count(page) == before + 1, "the poster to be shared")
    file_name, data = shared(page)
    assert file_name == "aske-stream-2026-11.png", file_name
    seen = page.evaluate("""async () => {
      const bytes = new Uint8Array(
        await (await fetch(document.querySelector('.poster-preview').src)).arrayBuffer());
      let text = '';
      for (const b of bytes) text += String.fromCharCode(b);
      return btoa(text);
    }""")
    assert base64.b64decode(seen) == data, "another picture was shared"
    keep_picture(f"poster-{name}", data)
    page.locator(".poster-actions").get_by_role("button", name=msg("poster.close")).click()
    expect(picture).to_have_count(0)


def run_posters(browser):
    context, page, errors, net = open_app(browser, [])
    for name, artists in POSTERS.items():
        check_poster(page, name, artists)
    # The month that is still running says so.
    home(page)
    seed(page, "plays", [play_record(1, NOW - timedelta(days=1), "Hoy", "Izaro")])
    go(page, "/recap?month=2026-12")
    open_poster(page)
    expect(page.get_by_text(msg("poster.unfinished"))).to_be_visible()
    finish(context, errors, net)
    print("ok poster: four kinds, 1080 x 1920, and what is shared is what is seen")


def run_posters_look(browser):
    context, page, errors, _ = open_app(browser, month_rows(POSTERS["full"]))
    look = Look(OUT)
    for language in LANGUAGES:
        set_language(page, language, "/recap?month=2026-11")
        page.get_by_role("button", name=msg("insights.poster", language)).click()
        expect(page.locator(".poster-preview")).to_be_visible()
        look.large(page, f"{language}-poster-sheet", "body", full=False)
    context.close()
    assert not errors, errors
    look.check()
    print("ok poster: its sheet in es, en and eu at 360 px with large text")


# ---------------- Stories ----------------


def label(page):
    return page.locator(".stories canvas").get_attribute("aria-label")


def count_of(page):
    return page.locator(".stories-bars span").count()


def open_stories(page, year=2026):
    go(page, f"/recap?year={year}")
    page.locator("button.year-card").click()
    expect(page.locator(".stories canvas")).to_be_visible()


def start(page, language="es"):
    page.get_by_role("button", name=msg("stories.start", language), exact=True).click()
    expect(page.locator(".stories-bars")).to_be_visible()


def step(page, key="ArrowRight"):
    before = label(page)
    page.keyboard.press(key)
    wait_for(page, lambda: label(page) != before, "another scene")


def settle(page):
    """Until the entrance of the scene has ended."""
    page.clock.run_for(2500)


def tap(page, share):
    box = page.locator(".stories-taps").bounding_box()
    page.mouse.click(box["x"] + box["width"] * share, box["y"] + box["height"] / 2)


def check_moving(page):
    """Tapping, holding, and going on by itself after 7 seconds."""
    first = label(page)
    tap(page, 0.8)
    wait_for(page, lambda: label(page) != first, "the next scene")
    tap(page, 0.1)
    wait_for(page, lambda: label(page) == first, "the scene of before")
    page.mouse.move(200, 400)
    page.mouse.down()
    page.wait_for_timeout(500)
    page.clock.run_for(9000)
    assert label(page) == first, "it went on while held"
    page.mouse.up()
    page.clock.run_for(7500)
    assert label(page) != first, "it did not go on by itself"
    second = label(page)
    page.keyboard.press("Space")
    page.clock.run_for(9000)
    assert label(page) == second, "it went on while paused"
    page.keyboard.press("Space")
    step(page, "ArrowLeft")
    print("ok stories: tap, hold, pause and 7 seconds each")


def check_scenes(page, name, words):
    """Goes through all of them; `words` has something each one must say."""
    assert count_of(page) == len(words), f"{count_of(page)} scenes"
    for i, (scene, word) in enumerate(words.items()):
        if i:
            step(page)
        assert word in label(page), f"{scene}: {word!r} is not in {label(page)!r}"
        settle_and_shoot(page, f"{name}-{i + 1}-{scene}")


def settle_and_shoot(page, name):
    settle(page)
    page.keyboard.press("Space")  # paused: a slow screenshot must not reach the next scene
    page.screenshot(path=os.path.join(OUT, f"{name}.png"))
    page.keyboard.press("Space")


def run_stories(browser):
    rows = before_that_year() + year_of_music(2026, JANUARY)
    context, page, errors, net = open_app(browser, rows, JANUARY)
    page.reload()
    title = msg("notices.recapYear", year=2026)
    expect(card(page, title)).to_be_visible()
    net.outside.clear()
    page.get_by_role("button", name=msg("notices.recapOpen")).click()
    expect(page.locator(".stories canvas")).to_be_visible()
    page.keyboard.press("Escape")
    wait_for(page, lambda: path_of(page) == "/", "the home screen, where it was opened")
    expect(card(page, title)).to_have_count(0)
    open_stories(page)
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(OUT, "stories-cover.png"))
    start(page)
    check_moving(page)
    check_scenes(page, "stories", {
        "intro": "2026",
        "minutes": msg("stories.minutes.label"),
        "artist": "Izaro",
        "songs": "5. ",
        "clock": msg("stories.clock.hour"),
        "streak": msg("stories.streak.label"),
        "discoveries": msg("stories.discoveries.artists"),
        "personality": msg("stories.personality.kicker"),
        "summary": msg("stories.summary.title", year=2026),
    })
    check_share(page)
    page.get_by_role("button", name=msg("stories.again")).click()
    wait_for(page, lambda: label(page).startswith(msg("stories.intro.kicker")), "the first scene")
    page.get_by_role("button", name=msg("stories.close")).click()
    wait_for(page, lambda: path_of(page) == "/recap?year=2026", "the year they were opened from")
    expect(page.locator(".stories")).to_have_count(0)
    assert not page.evaluate("() => document.getElementById('root').inert"), "the app stays inert"
    finish(context, errors, net)
    print("ok stories: nine scenes, shared, and closing goes back")


def check_share(page):
    page.get_by_role("button", name=msg("stories.shareSummary")).click()
    wait_for(page, lambda: share_count(page) == 1, "the summary to be shared")
    file_name, data = shared(page)
    assert file_name == "aske-stream-2026-summary.png", file_name
    keep_picture("shared-summary", data)
    step(page, "ArrowLeft")
    page.get_by_role("button", name=msg("stories.share"), exact=True).click()
    wait_for(page, lambda: share_count(page) == 2, "one scene to be shared")
    file_name, data = shared(page)
    assert file_name == "aske-stream-2026-personality.png", file_name
    keep_picture("shared-personality", data)
    step(page)


def run_short_stories(browser):
    """A year begun in October, and one with four listens."""
    rows = year_of_music(2026, JANUARY, first=10)
    context, page, errors, net = open_app(browser, rows, JANUARY)
    since = datetime.fromtimestamp(rows[0]["startedAt"] / 1000, MADRID).day
    note = msg("stories.since", day=since, month=msg("stories.month.10")).rstrip(".")
    open_stories(page)
    start(page)
    check_scenes(page, "partial", {
        "intro": note,
        "minutes": msg("stories.minutes.label"),
        "artist": msg("stories.artist.kicker"),
        "songs": msg("stories.songs.title"),
        "clock": msg("stories.clock.day"),
        "streak": msg("stories.streak.kicker"),
        "personality": msg("stories.personality.kicker"),
        "summary": note,
    })
    finish(context, errors, net)
    few = [
        play_record(i, datetime(2026, 12, 30, 20, i, tzinfo=MADRID), "Lau teilatu", "Itoiz")
        for i in range(4)
    ]
    context, page, errors, net = open_app(browser, few, JANUARY)
    open_stories(page)
    start(page)
    check_scenes(page, "few", {
        "intro": "2026", "minutes": "13", "artist": "Itoiz", "summary": "Lau teilatu",
    })
    finish(context, errors, net)
    print("ok stories: partial with its note, and only four scenes with four listens")


def run_dates(browser):
    """The last minute of the year against the first one, and addresses that cannot open."""
    rows = year_of_music(2026, JANUARY)
    last = datetime(2026, 12, 31, 23, 58, tzinfo=MADRID)
    context, page, errors, net = open_app(browser, rows, last)
    go(page, "/recap?year=2026")
    expect(page.locator("section.year-card")).to_contain_text(msg("stories.card.soon"))
    go(page, "/recap/2026")
    expect(page.locator(".toasts")).to_contain_text(msg("stories.err.early", year=2027))
    wait_for(page, lambda: path_of(page) == "/recap", "the Recap")
    expect(page.locator(".stories")).to_have_count(0)
    page.clock.set_system_time(datetime(2027, 1, 1, 0, 1, tzinfo=MADRID))
    go(page, "/recap/2026")
    expect(page.locator(".stories canvas")).to_be_visible()
    page.keyboard.press("Escape")
    for address in ("/recap/2019", "/recap/hola"):
        go(page, address)
        expect(page.locator(".toasts")).to_contain_text(msg("stories.err.noData"))
        wait_for(page, lambda: path_of(page) == "/recap", "the Recap")
    finish(context, errors, net)
    print("ok dates: closed on 31 December, open on 1 January")


# ---------------- Music ----------------


def media(page):
    return page.evaluate(
        "() => window.__media.map((m) => ({ on: !m.paused, time: m.currentTime, src: m.src }))"
    )


def queue_of(page):
    state = player(page)
    return {k: v for k, v in state.items() if k not in ("position", "savedAt", "updatedAt")}


def download_songs(page):
    page.locator(".tabbar .tab").last.click()
    for i, video in enumerate(SONGS):
        page.fill(".dl-search input", f"https://www.youtube.com/watch?v={video}")
        page.press(".dl-search input", "Enter")
        button = page.locator(".dl-link .btn.primary")
        if button.count():
            button.click()
        wait_downloads(page, SONGS[: i + 1])
    return page.evaluate(ALL, "tracks")


def run_music(browser):
    context, page, errors, net = open_app(browser, [], JANUARY, MEDIA)
    tracks = download_songs(page)
    start_day = datetime(2026, 5, 1, 20, 0, tzinfo=MADRID)
    seed(page, "plays", [
        play_record(i, start_day + timedelta(days=i), t["title"], t["artist"])
        for i, t in enumerate(tracks * 6)
    ])
    home(page)
    page.locator(".track").first.locator(".track-main").click()
    wait_for(page, lambda: media(page) and media(page)[0]["time"] > 0.5, "the song")
    net.outside.clear()
    before, plays = queue_of(page), len(page.evaluate(ALL, "plays"))
    open_stories(page)
    wait_for(page, lambda: not media(page)[0]["on"], "the player to be paused")
    paused_at = media(page)[0]["time"]
    start(page)
    wait_for(page, lambda: any(m["on"] for m in media(page)[1:]), "the music of the stories")
    page.get_by_role("button", name=msg("stories.mute")).click()
    expect(page.get_by_role("button", name=msg("stories.unmute"))).to_be_visible()
    page.keyboard.press("Space")
    wait_for(page, lambda: not any(m["on"] for m in media(page)), "silence while paused")
    page.keyboard.press("Space")
    while label(page) and msg("stories.summary.title", year=2026) not in label(page):
        step(page)
    assert not media(page)[0]["on"], "the player sounds under the stories"
    page.keyboard.press("Escape")
    wait_for(page, lambda: media(page)[0]["on"], "the song of before")
    assert not any(m["on"] for m in media(page)[1:]), "the stories still sound"
    assert abs(media(page)[0]["time"] - paused_at) < 2, "another point of the song"
    assert queue_of(page) == before, "the queue changed"
    assert len(page.evaluate(ALL, "plays")) == plays, "the stories count as listening"
    # Paused before: still paused after.
    page.evaluate("() => window.__media[0].pause()")
    open_stories(page)
    start(page)
    wait_for(page, lambda: any(m["on"] for m in media(page)[1:]), "the music again")
    page.keyboard.press("Escape")
    expect(page.locator(".stories")).to_have_count(0)
    page.wait_for_timeout(500)
    assert not any(m["on"] for m in media(page)), "something was put on"
    finish(context, errors, net)
    print("ok music: its own player, and the song of before goes on where it was")


# ---------------- Stillness and look ----------------


def run_still(browser):
    rows = before_that_year() + year_of_music(2026, JANUARY)
    context, page, errors, net = open_app(browser, rows, JANUARY, reduced_motion="reduce")
    open_stories(page)
    expect(page.get_by_text(msg("stories.hint.still"))).to_be_visible()
    start(page)
    first = label(page)
    frame = "() => document.querySelector('.stories canvas').toDataURL()"
    page.clock.run_for(300)
    before = page.evaluate(frame)
    page.clock.run_for(15000)
    assert label(page) == first, "it goes on by itself"
    assert page.evaluate(frame) == before, "something moves"
    step(page)
    page.clock.run_for(100)  # it is drawn on the next frame
    assert page.evaluate(frame) != before, "the next scene was not drawn"
    finish(context, errors, net)
    print("ok reduced motion: nothing moves and it waits for a tap")


def run_stories_look(browser):
    rows = before_that_year() + year_of_music(2026, JANUARY)
    context, page, errors, _ = open_app(browser, rows, JANUARY)
    look = Look(OUT)
    for language in LANGUAGES:
        set_language(page, language, "/recap?year=2026")
        page.locator("button.year-card").click()
        expect(page.locator(".stories canvas")).to_be_visible()
        look.large(page, f"{language}-stories-cover", ".stories", full=False)
        page.set_viewport_size(NARROW)
        start(page, language)
        for i, scene in enumerate(SCENES):
            if i:
                step(page)
            settle_and_shoot(page, f"{language}-stories-{i + 1}-{scene}")
        look.large(page, f"{language}-stories-end", ".stories", full=False)
        page.keyboard.press("Escape")
    context.close()
    assert not errors, errors
    look.check()
    print("ok stories: es, en and eu at 360 px with large text")


if __name__ == "__main__":
    run_checks([
        run_charts, run_posters, run_posters_look, run_stories, run_short_stories, run_dates,
        run_music, run_still, run_stories_look,
    ], OUT)
