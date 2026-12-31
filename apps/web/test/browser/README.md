# Browser tests (Playwright, Python)

End-to-end tests that drive the real app in Chromium against `wrangler dev` (port 8787).
Not in CI yet.

```
pip install playwright && python -m playwright install chromium
npm run db:migrate:local
```

| Test                                    | Build to serve (then copy `media/` to `apps/web/dist/test-media/` and restart wrangler dev) |
| --------------------------------------- | ------------------------------------------------------------------------------------------- |
| `v4_test.py`, `v6_onboarding.py`        | `npm run build -w @aske/web`                                                                |
| `v5_fakenative.py`, `v7_drive.py`       | `npm run build -w @aske/web -- --mode fakenative` (Android app with fake plugins)           |
| `v8_drive_web.py`                       | `VITE_GOOGLE_CLIENT_ID=test npm run build -w @aske/web`                                     |
| `v9_095.py`, `v10_096.py`, `v11_097.py` | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy: the test serves it)    |
| `v13_import.py`                         | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy: the test serves it)    |
| `v13_import.py --web`                   | `npm run build -w @aske/web` (no `media/` copy)                                             |
| `v14_export.py`                         | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v14_export.py --web`                   | `npm run build -w @aske/web` (no `media/` copy)                                             |
| `v15_youtube.py`                        | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v16_lyrics.py`                         | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v17_audio.py`                          | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v18_similar.py`                        | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v19_old_worker.py`                     | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v19_old_worker.py --web`               | `npm run build -w @aske/web` (no `media/` copy)                                             |
| `v20_now_playing.py`                    | `npm run build -w @aske/web` (no `media/` copy)                                             |
| `v21_sessions.py`                       | `npm run build -w @aske/web` (no `media/` copy)                                             |
| `v22_mixes.py`                          | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v23_long_list.py`                      | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v24_play_priority.py`                  | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v25_reorder.py`                        | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v26_study.py`                          | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v27_keep_share.py`                     | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v28_stats_update.py`                   | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v29_settings_notices.py`               | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v29_settings_notices.py --web`         | `npm run build -w @aske/web` (no `media/` copy)                                             |
| `v30_recap.py`                          | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v31_radio.py`                          | `npm run build -w @aske/web -- --mode fakenative` (no `media/` copy)                        |
| `v31_radio.py --web`                    | `npm run build -w @aske/web` (no `media/` copy)                                             |

`v9_095.py` makes its own test song with `ffmpeg` when `media/song.webm` is missing, and answers
the Hub and YouTube thumbnails itself, so it needs no network. `v10_096.py` and `v11_097.py` reuse
its helpers. `v11_097.py` checks the opening animation and saves videos and screenshots to
`shots/shots97/`. `v13_import.py` also reuses them: it checks the Download screen and bringing
playlists from Spotify (with `--web`, the paste field), and saves screenshots to `shots/shots13/`.
`v14_export.py` checks moving playlists to Spotify / YouTube Music and saves screenshots to
`shots/shots14/`. `v15_youtube.py` checks that a broken YouTube download fixes itself with the
stable and then the nightly yt-dlp, and the waiting notice when nothing fixes it; it saves screenshots
to `shots/shots15/`. `v16_lyrics.py` answers LRCLIB itself and checks the synced lyrics, the jump
when tapping a line, the cache after a reload and the setting that turns them off; it saves screenshots
to `shots/shots16/`. `v17_audio.py` makes a short song with `ffmpeg` and checks that the crossfade setting survives a
reload, that the next song starts before the end with 4 s (and not with 0 s) and the handover to the
second player: sampled every 10 ms, the outgoing song never goes silent for more than 60 ms and the two
players are at most 40 ms apart, also when the file of the second one arrives 2 s late; it saves
screenshots to `shots/shots17/`. `v18_similar.py` checks similar songs, with the mixes off: the question about learning (asked once), the spark in the full screen player turning them on and off (also while it searches), that the spark does not drag the cover and stays whole at 360 px, suggestions with a spark (at most 10, spaced out), only the next ones downloaded, "Change similar songs" in the queue, playing one and saving it with its sheet (the bookmark stays lit), the 15-minute expiry (with `page.clock`), the YouTube failure notice, the tip, the shuffle and changing list, only new songs by default, waiting (not skipping) for a far suggestion to download, a failed download, the refill and the "include your own" switch; it saves screenshots to `shots/shots18/`. `v19_old_worker.py` simulates an old Cloudflare Worker by answering `/api/health` with version 0.9.0 (it needs `apps/api` running with the key from `.dev.vars.example`): the banner shows once and does not come back, Settings lists what is missing and opens the help article, the playlist menu has no "take out of the library" and a pasted SoundCloud link has no download button; then the version becomes the current one and all of it comes back. With `--web`, "Load more" goes through the Hub for 0.9.0 and through the Worker for the current version. It saves screenshots to `shots/shots19/`. Rebuild the normal `dist` afterwards. `v21_sessions.py` checks closing the session of one device with two browsers (it needs
`apps/api` running with the key from `.dev.vars.example`, or set `ACCESS_KEY`, and `ffmpeg`; it
closes every session of that local server): a `v1` token that registers itself, rename, the states of
the panel at phone width, that only a confirmed closed session deletes the offline Cloudflare copy,
that the song of "This device" survives, close all the others, the notice and the toast, and an old
server. It saves screenshots to `shots/shots21/` and takes about 70 s.

`v22_mixes.py` checks the daily and weekly mixes with `page.clock` and a fake connection type: a mix
has no link and counts "n of total" until all its audio is on the phone, tomorrow's is prepared today
and shows without internet, on mobile data the previous one stays until the switch in Settings allows
it, a song that keeps failing for an hour is dropped, Monday, the data saved by the 0.23 (complete and incomplete),
the cards and the mix view (also at 360 px), playing a new song, saving the week as a playlist,
turning the mixes off and that nothing is learnt without permission; it saves screenshots to
`shots/shots22/`.

`v24_play_priority.py` checks that a touched suggestion goes before the user's downloads and
interrupts the running one, which ends afterwards, and that the music carries on by itself after a
pause from outside (`window.__endInterruption()`) but not after a pause by the user. It reuses
`v18_similar.py` and `v22_mixes.py` and saves screenshots to `shots/shots24/`.

`v23_long_list.py` fills the library with 1000 songs and checks that only the rows near the screen are
drawn, without gaps (also with big text), that search, select all and play act on the whole list, that
coming back to the app does not draw it again, and that a server that does not answer does not hold the
opening screen.

`v25_reorder.py` reorders a playlist of 1000 songs: few rows drawn and no gaps, and the saved order is
right after dragging near, far with the list scrolling by itself (mouse and finger), with the keyboard
and after cancelling with Escape. It reuses `v23_long_list.py`.

`v26_study.py` checks the study mode with `page.clock` and the fake watcher
(`test/fake-native/studyGuard.ts`): the time ring, the music carrying on after the chime (and staying
paused if it was), starting with music on (same song, no jump) and a playlist that waits for it and for the
queue, the allowed apps and their permissions, the notices, a ring that does not move and
the 30 s exit. It also looks for cut or overlapping texts in the three languages, with normal and large
text, and saves screenshots to `shots/shots26/`. The sizes can run on their own (`python v26_study.py
360x640`, `390x844` or `844x390`), at most two at the same time: with four, wrangler dev hangs.

`v27_keep_share.py` checks keeping a suggestion: its sheet with and without a playlist playing, choosing a
playlist before the download ends, a failed download and the second try, and 100 playlists. Also the
three dots on a suggestion (not saved, saving and saved), sharing a song or a playlist link, and a shared
list opened before the app is set up. It answers the Hub itself, looks for cut texts in the three
languages at 360 px with large text, and saves screenshots to `shots/shots27/`.

`v28_stats_update.py` checks the notice about the updated privacy policy for someone who had accepted the
statistics: nothing new is sent before the answer, closing it changes nothing, accepting starts the new
data and turning the Recap off deletes what was sent but keeps the history. It saves screenshots to
`shots/shots28/`.

`v29_settings_notices.py` checks Settings by category (each setting found with the search, going back and
old addresses), the home screen cards, the notification permission and a tapped notification. It looks for
cut texts in the three languages and saves screenshots to `shots/shots29/`. The checks can run on their
own (`python v29_settings_notices.py settings taps`), at most two processes per server.

`v30_recap.py` checks the Recap with a year of music put in IndexedDB: the charts, the four posters, the
yearly stories (complete, partial and almost empty), 31 December against 1 January, the song of before
going on when they close, reduced motion, the shared PNG (1080 × 1920) and that nothing new is sent to
the Hub. It saves screenshots to `shots/shots30/`.

`v31_radio.py` checks the radio with real streams from a small server of its own (it needs `ffmpeg`):
home, recents, name and photo of a station, a cut that comes back by itself, each reason why it does not,
with "Try again", and the title the station sends. With `--web`, a station that the browser blocks. It
saves screenshots to `shots/shots31/`. Both can run only some checks (`python v31_radio.py cuts`).

`fakedrive.py` is an in-memory Google Drive v3 answered through Playwright request
interception: the test must keep calling Playwright (`page.wait_for_timeout`, not
`time.sleep`) while the app talks to it. Env vars: `BASE`, `CHROME_PATH`. Screenshots go to `shots/`.

The documentation pictures are made by a separate script (`npm run docs:media`): see
[scripts/docs-media](../../../../scripts/docs-media/README.md).
