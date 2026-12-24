# Android app

The Android app is the same React app as the web version, wrapped in
[Capacitor 9](https://capacitorjs.com/) with a few native pieces. It is
distributed as an APK through GitHub Releases (not the Play Store) and updates
itself from inside the app. It needs Android 8 (API 26) or later.

```
apps/mobile/
├─ capacitor.config.json      app id, web folder, mixed content, safe-area insets
├─ scripts/gradle.mjs         runs the Gradle wrapper on any OS
└─ android/                   native project (committed; build output is ignored)
   └─ app/src/main/java/io/github/ando144/askestream/
      ├─ MainActivity.java     registers our plugins
      ├─ AskeNativePlugin.java keep-awake + in-app updates
      ├─ DownloaderPlugin.java YouTube downloads with yt-dlp (search fallback, playlists, engine updates)
      ├─ GoogleDrivePlugin.java Google sign-in for Drive (Play services Identity, drive.file only)
      └─ DownloadService.java  foreground service + progress notification while downloading
```

## How playback works in the background

Playback stays in the WebView's `<audio>` element, so the queue, offline cache,
device files, podcasts and radio share one code path with the web app.

| Problem on Android                                       | Solution                                                                                                                  |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| WebViews have no system media notification               | `@capgo/capacitor-media-session`: native media session + notification + lock-screen controls                              |
| The OS may kill a background app                         | That plugin runs a `mediaPlayback` foreground service while something is playing or paused                                |
| Streaming can stall with the screen off                  | `AskeNative.keepAwake` holds a partial wake lock + Wi-Fi lock only while playing (renewed every 10 min, expires after 30) |
| `http://` radio streams are blocked inside an https page | `allowMixedContent` + `usesCleartextTraffic` (only audio streams are http)                                                |
| Back button would close the app and stop the music       | Back closes what is open, goes back, and on the home screen moves the app to the background                               |

`apps/web/src/native/mediaControls.ts` hides the difference: the browser uses
the standard Media Session API, the app uses the native plugin.

## Security: http traffic

The app allows `http://` traffic (`usesCleartextTraffic` and `allowMixedContent`) because many
radio stations only broadcast that way. The risk is that this audio travels unencrypted over the
network. It is acceptable because it is public radio audio and `http` is only loaded for those
streams: calls to the API and to Google always go over https.

Also, the `android.yml` workflow has read-only permissions by default; only the `apk` job can
write (to publish the release) and the checkout does not keep credentials.

## Android Auto

`AskeAutoService` (a `MediaBrowserServiceCompat`) lets the car browse the library and control
playback. The audio still plays in the WebView; the service only mirrors it.

- It has its own `MediaSessionCompat`. It does not reuse the one of
  `@capgo/capacitor-media-session`: that token is private and its service only exists while music
  plays, while ours exists as long as Android Auto is connected.
- `AskeAutoPlugin` (JS `native/auto.ts`) and the service talk through the `AutoHub` singleton
  (same process, no AIDL). The web app pushes the tree, the current song and the playback state;
  the car's buttons come back as `action` events.
- `onGetRoot` only answers Android Auto (`com.google.android.projection.gearhead`) and the app
  itself, so other media browsers do not list a second player.
- If the app is not open the car shows one item, "Open Aske Stream on your phone": Android does
  not let a service open the activity from the background.
- The tree has text only (no per-song covers); "Now playing" does carry the cover.
- Because the APK is not installed from Google Play, Android Auto hides it until the user turns
  on developer settings in Android Auto (tap the version 10 times) and enables
  **Unknown sources**. Test with the Desktop Head Unit (DHU) or a real car.

## Widgets (phase 16)

Three home-screen widgets, each resizable from 4x1 to 4x2: `ComboWidgetProvider` ("Aske Stream",
player plus shortcuts when stretched), `PlayerWidgetProvider` and `ShortcutsWidgetProvider`.

- **Data flow:** the web app already pushes the current song and playback state to `AutoHub`
  (for Android Auto). `AutoHub` observers tell `WidgetStore`, which saves the last song (title,
  artist, cover up to 256 px) in `SharedPreferences` and `filesDir/widget/`; `WidgetUpdater`
  repaints only when something visible changed. Radio is never saved. `WidgetDisplay` (pure Java,
  JUnit-tested in `testReleaseUnitTest`) decides which buttons and subtitle to show.
- **Orders:** with the app alive, the buttons send a broadcast to `WidgetActionReceiver`, which
  calls `AutoHub.dispatch` and reaches the web's `handleAutoAction`. Nothing opens.
- **Plan B:** with the app dead, play opens `MainActivity` with the extra `aske_widget=play`;
  `WidgetPlugin` hands it to the web (`widget/launch.ts`), which resumes the last song, and the app
  goes back to the background once it is playing. If Android blocks the start, the widget shows
  "Tap to keep listening" and a notification. Shortcuts always open the app (`play`, `shuffle`,
  `library`, `search`).
- **Test on a phone** (no Android SDK on the dev machine; the CI workflow only compiles and runs JUnit):

| Case                                          | Expected                                                    |
| --------------------------------------------- | ----------------------------------------------------------- |
| Add the three widgets and stretch them        | 4x1 shows player only; 4x2 adds the shortcuts               |
| Play, pause, next, previous with the app open | Works without opening anything; title and cover update      |
| App swiped away, tap play                     | App opens briefly, last song resumes, returns to home       |
| Battery restrictions on, app killed, tap play | Widget says "Tap to keep listening"; tapping opens the app  |
| Never played anything                         | "Tap to choose music"; opens the library                    |
| Shuffle, Search, Library                      | Opens the app: all songs at random, search focused, library |
| Listening to radio, then close the app        | Widget keeps the last song, not the station                 |

## YouTube downloads

The phone downloads; the Worker never touches YouTube audio (datacenter IPs
are blocked and it would not be the owner's own traffic).

| Piece          | How                                                                                                                                                                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine         | [youtubedl-android](https://github.com/yausername/youtubedl-android) 0.18: Python 3.12 + yt-dlp + **QuickJS** (yt-dlp needs a JavaScript runtime for YouTube since 2025.11). No ffmpeg: audio is kept as downloaded (Opus in WebM), nothing is re-encoded |
| Engine updates | `YoutubeDL.updateYoutubeDL(STABLE)` fetches the latest yt-dlp from its GitHub releases: automatically once a week and before the first download, or by hand (Download → Downloader → Update). No app update needed when YouTube changes                   |
| Search         | YouTube's own search API (InnerTube, `packages/shared/src/youtube.ts`) through `CapacitorHttp` (no CORS in the app); YouTube Music for "Songs". If it ever returns nothing, falls back to `yt-dlp ytsearch20:`                                            |
| Queue          | `apps/web/src/stores/downloads.ts`: one song at a time, persisted (survives closing the app), duplicates skipped by YouTube id, playlists optionally recreated in the library                                                                             |
| Where songs go | Library on the phone → OPFS like imported files. Cloudflare library → uploaded through `/api/ingest/tracks` (WebM accepted), optionally kept on the phone in the offline cache without downloading it again                                               |
| Covers         | Video thumbnail (maxres, then hq), centre-cropped to a square JPEG in a canvas                                                                                                                                                                            |
| Metadata       | Same cleanup rules as the CLI (`metadataFromYoutube`: "Artist - Title (Official Video)" → artist + title; YouTube Music fields when present)                                                                                                              |
| Background     | `DownloadService` (`dataSync` foreground service) with a progress notification whose texts come from the web side (user's language)                                                                                                                       |
| Size           | One APK per processor type (Python is ~15 MB each): `aske-stream-X.apk` (arm64, nearly all phones), `aske-stream-armv7-X.apk` (old 32-bit phones). The updater picks the right one                                                                        |

"Send to phone": on the computer (Cloudflare library) the Download screen
searches through the Worker (`/api/youtube/search`) and stores picks in D1
(`send_queue`, migration 0003). The app checks that list on start, when it
comes back to the foreground and every 5 minutes while open, downloads, and
marks each item done (with a count) or failed (with the reason).

"Share → Aske Stream": `MainActivity` declares an `ACTION_SEND` / `text/plain` intent filter, so
Aske Stream appears in the share menu of YouTube and YouTube Music (which share links as plain
text). `ShareTargetPlugin` (`ShareTarget`) hands that text (at most 2000 characters) to the web
side, both on a cold start and with the app already open, and marks the intent as handled so it is
not repeated. `share/sharedLink.ts` only accepts YouTube links; the app then offers to download the
song or to pick songs from the playlist. The title comes from YouTube's public oEmbed service.
It needs no extra permission.

Browser tests of these flows run against fake native plugins:
`vite build --mode fakenative` swaps
`src/native/{platform,downloader,askeNative,googleDrive,shareTarget}` (among others, see
`vite.config.ts`) for `apps/web/test/fake-native/*`.

### Downloads in the background

The phone keeps its own queue (`DownloadQueue`, saved to disk) and `DownloadService`, a `dataSync`
foreground service, downloads one song at a time, also with the app closed. If Android refuses to
start the service from the background, the reason is logged (`Log.w`) and downloads go on without it.

The WebView renderer priority is left at its default, which never gives it up when the app is
hidden. Up to 0.23 it was waived after a batch of downloads, which let Android demote and freeze the
hidden page.

### Download priority

`DownloadOrder` (pure Java, JUnit) sorts the queue; inside a level, by arrival. The web side sends
the same numbers (`downloads/types.ts`).

| Level | Name     | What                                                           |
| ----- | -------- | -------------------------------------------------------------- |
| 3     | `now`    | The suggested song just tapped and being waited for (only one) |
| 2     | `soon`   | Suggested songs about to play                                  |
| 1     | `mix`    | Mixes, ahead of time                                           |
| 0     | `normal` | Everything else: the user's downloads and imported playlists   |

Only `now` interrupts a running download, and only below 70 %; otherwise it waits for that one to
finish. If yt-dlp has no process to stop yet (engine starting, or between two YouTube clients), it is
tried again on its next progress report. The interrupted song goes back first of its level, starts
from zero and does not count as a failed attempt. `now` also skips the wait left by another song's
network failure, but still waits before retrying its own.

### Another app takes the audio

The media notification, the car and the widgets ask the player to sound (`resume()`), rather than
toggle. After a cut that neither the user nor the player caused, `AskeNative.watchInterruption`
looks at what the phone is playing (`AudioPlaybackCallback`, no permission): Android sends nothing
when an app that took the audio focus for good goes quiet. The music carries on after about 2 s of
silence. It does not if the user paused, the headphones were unplugged, no other app was heard in
the first 5 s or the cut lasted 30 minutes.

Unplugged headphones: `AskeNativePlugin` keeps one `ACTION_AUDIO_BECOMING_NOISY` receiver while the
music plays (from `keepAwake` until its delayed release, 10 s after a pause) and while a cut is
watched. It stops watching and sends `becomingNoisy`, which the web app treats as a pause by the
user.

Carrying on is a guess, not a guarantee: a muted video kept open may count as audio, and between
two videos the music may come back for a moment.

### Play button that did not respond (0.23)

Shown by reading the code:

- After a batch of downloads the app waived the renderer priority of the hidden page.
- The notification button only reaches JavaScript, so a frozen page never answers.
- While a suggested song was getting ready, the notification showed "play" and the tap was ignored.
- A failed `audio.play()` was silent: no retry, warning or log.

Assumed, not proven: that what happened on the phone was Android freezing the hidden page some time
after the music stopped. To check it on 0.23.1: force stop, play a song saved on the phone without
downloading anything, watch a video with sound in another app, wait 15 min and tap play in the
notification; then repeat after downloading one song. If only the second fails, it is confirmed.

### To test on a phone

| Case                                                          | Expected                                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Video with sound in another app, then stop it                 | Music carries on after 2-3 s                                                         |
| Pause by hand, then watch a video                             | Stays paused                                                                         |
| Unplug the headphones, while playing and during a video       | Stops and does not move to the speaker                                               |
| Incoming call, then hang up                                   | Carries on                                                                           |
| Play after 1 h paused, battery "optimised" and "unrestricted" | Sounds at the first tap                                                              |
| Cut where the other app never makes sound (unchecked risk)    | Stays paused (our own audio may be taken for another app's and resume at about 12 s) |
| Downloads running, tap a suggested song not downloaded yet    | Interrupts below 70 %, else it is the next one                                       |
| Leave the app on Wi-Fi, open it the next day without internet | Today's mix is there and plays completely                                            |

## Google Drive sign-in

`GoogleDrivePlugin` asks Google Play services for a Drive token with the
`drive.file` permission (`Identity.getAuthorizationClient`). The first time,
Google shows its account picker and "Allow" screen; after that every call
returns a fresh token silently. Google recognises the app by its package name
and the SHA-1 of the signing key, so a build signed with another key (a debug
build, or a fork) gets `DEVELOPER_ERROR 10` until its own Android OAuth
client exists. Setup: [google-drive.md](google-drive.md).

## Cloudflare setup and QR plugins

- `CloudflareApiPlugin` (`CloudflareApi`): makes the HTTPS calls to `api.cloudflare.com/client/v4`
  for the in-app Cloudflare wizard (the WebView cannot, because of CORS). It takes a bearer token,
  JSON or text multipart parts, and returns status and body. The token is never saved or logged.
- `QrScannerPlugin` (`QrScanner`): opens the Google Play services code scanner to read a
  pairing QR. It rejects with `cancelled` or `unavailable` (no Play services).
- `cf-bundle`: the build copies the Worker (`index.js`), a `manifest.json` (version,
  migrations, asset hashes) and the web files (`site/`) into the APK assets, served at
  `https://localhost/cf-bundle/…`. Generated by `scripts/bundle-worker.mjs`; it adds about 2-4 MB.

## Permissions

| Permission                                                   | Why                                                                         |
| ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `INTERNET`                                                   | Streaming, Google Drive, your Cloudflare, radio catalogue, update check     |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`    | Keep playing with the screen off, with the playback notification            |
| `WAKE_LOCK`                                                  | Keep CPU and Wi-Fi awake while (and only while) music plays                 |
| `REQUEST_INSTALL_PACKAGES`                                   | In-app updates. Android still asks the user to confirm every installation   |
| `USE_EXACT_ALARM` (`SCHEDULE_EXACT_ALARM` up to Android 12L) | Study mode: ring the end-of-session chime on time, even with the screen off |

No contacts, location, microphone or storage-wide permission is requested. `allowBackup` is off so the device token never ends up in a cloud backup.

## Study mode (`StudyLock` plugin)

`StudyLock` (Java, with `StudyChimeReceiver` and `ChimePlayer`) backs the study screen:

- `pin()` / `unpin()` call `startLockTask()` / `stopLockTask()` (screen pinning). Android shows
  its own "Pin app?" dialog; the app cannot skip it. If "App pinning" is off in Settings, the
  dialog may not appear on older Android (8), so `openPinSettings()` opens Security settings.
- `scheduleChime()` sets an exact alarm for the end of the session; `chimeNow()` plays the three
  bells unless JS already did (`lastChimedEndsAt`). This is why the app declares
  `USE_EXACT_ALARM` (and `SCHEDULE_EXACT_ALARM` up to API 32): the bell must ring on time with
  the screen off, and a normal alarm could be delayed by Doze.
- Limit: screen pinning is not a kiosk. The user can leave it holding Back and Overview, and some
  manufacturers change how incoming calls behave while pinned. The app's own exit asks for a
  30-second hold on purpose, to avoid leaving by accident.

## Send to phone through the Hub

Browsers cannot download from YouTube, so people without Cloudflare (a computer using Drive or
"This device") can send songs to a phone through the Aske Hub. The sender picks songs, the Hub
stores only the references (YouTube id, title, artist) under a one-time 6-symbol code, and the
sender's screen shows it with a QR. On the phone, **Download → Receive** scans the QR (or takes the
typed code), claims the list (which deletes it) and queues the songs in the downloader. Any phone
can also send to another phone: select songs in the library, or use the play queue, and the
sending phone shows the QR. Only songs that come from YouTube can be sent. The list expires after
24 hours. See `docs/hub.md`.

## In-app updates

1. Once a day (and from **Settings → App → Check for updates**) the app asks
   `api.github.com/repos/Ando144/aske-stream/releases/latest`.
2. If the release is newer than the installed version and has an `.apk`
   asset, Settings shows it with its notes; a toast announces it once.
   If the release needs a newer Android than the phone has (`missingAndroid` in
   `native/releases.ts`), Settings says so instead of offering a download.
3. **Update now** downloads the APK natively into the app's private cache
   (https only, redirects followed, size-capped, progress shown).
4. The first time, Android requires "Install unknown apps" for Aske Stream.
   The app explains it in plain words, opens that screen, and continues by
   itself when the user comes back.
5. Android's installer asks for confirmation and only accepts the update if
   it is signed with **the same key** as the installed app. Data is kept.

Versions come from the root `package.json` (`0.2.0` → `versionCode` 200).

## Releasing a new version

1. Bump `"version"` in the root `package.json` (and the workspaces) and add
   `docs/releases/v<version>.md` with the notes users will see.
2. Commit and `git push`, then `git tag v<version>` and `git push origin v<version>`.
3. The **Android app** workflow builds the signed APK, checks the tag matches
   the version and publishes the GitHub Release. Every installed app offers
   the update within a day.

Running the workflow by hand ("Run workflow") builds a test APK as a
downloadable artifact without publishing anything.

## Signing key

The release key lives **outside git**, in `.secrets/` at the repository root
(ignored), with a Spanish read-me explaining what each file is. GitHub Actions
gets it from four repository secrets:

| Secret                      | Value                                     |
| --------------------------- | ----------------------------------------- |
| `ANDROID_KEYSTORE_BASE64`   | `aske-release.keystore` encoded as base64 |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password                         |
| `ANDROID_KEY_ALIAS`         | `aske-stream`                             |
| `ANDROID_KEY_PASSWORD`      | key password                              |

**Back up `.secrets/`.** Losing the key means existing installs can no longer
be updated (users would have to uninstall, losing music stored on the phone).

## Building locally (optional)

Needs JDK 21 and the Android SDK (platform 37). With `ANDROID_HOME` set:

```bash
npm run android:apk          # signed release APK if .secrets/ exists, else unsigned
npm run apk:debug -w @aske/mobile
```

Output: `apps/mobile/android/app/build/outputs/apk/`.

## Known limits

- **Offline rotation with the app fully closed** is not done yet. Android's
  background workers (WorkManager) cannot reach the WebView's storage where the
  offline songs live, so this needs the cache to move to native storage first.
  It needs the offline cache to move to native storage first. Today the
  rotation runs whenever the app is open or playing, which covers normal use.
- iPhone: no app; the web version works in Safari (background playback there
  depends on WebKit).
- YouTube sometimes asks downloaders to prove they are not a robot ("Sign in
  to confirm you're not a bot"). It depends on YouTube and the network; the app
  explains it and the fix is usually waiting and updating the downloader.
- Only download what you have the right to, for personal use.

## Storage budget

`GET /api/library/storage` sums the audio sizes (plus ~80 KB per cover) and
returns the budget, 10 GB by default (`STORAGE_LIMIT_GB` var): Cloudflare R2's
free allowance. Uploads stop at 95 % of it with `507 storage_full`, so the
bill stays at zero. Settings → Storage shows it, together with the songs on
the phone, the offline copies and the phone's free space.
