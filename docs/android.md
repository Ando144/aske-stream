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
      ├─ StudyLockPlugin.java  study mode: screen pinning, portrait lock, end-of-session chime
      ├─ StudyGuardPlugin.java study mode with allowed apps: app list, permissions, the guard
      ├─ StudyGuardService.java foreground service that watches the app in front during a session
      ├─ DownloadService.java  foreground service + progress notification while downloading
      ├─ NoticesPlugin.java    new-version and Recap notifications (settings, permission, taps)
      ├─ NoticeJobService.java the two daily checks behind those notifications
      ├─ IcyPlugin.java        what a radio station is playing (IcyReader, IcyParser)
      └─ ImageSharer.java      shares the Recap pictures (used by AskeNativePlugin)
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
`src/native/{platform,downloader,askeNative,googleDrive,shareTarget,notices,icy}` (among others, see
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

## Notifications (`AskeNotices`)

`NoticeJobService` is run by Android's `JobScheduler` (no WorkManager, no new dependency), also
with the app closed. It is not exported and needs `BIND_JOB_SERVICE`.

| Job         | Network | What it does                                                                |
| ----------- | ------- | --------------------------------------------------------------------------- |
| New version | Any     | Asks GitHub for the latest release and notifies if it has an APK that fits  |
| Recap ready | None    | Days 1 to 10: the month before, if it has music. All January: the year wins |

- Both run about once a day; Android chooses when. Between 22:00 and 9:00 they arrive silently.
- Each version, month or year is announced once, and not if the app already showed it
  (`markSeen`).
- Java cannot read the app's data: the web side sends `configure` with the switches, the months
  with music and the texts, already translated. A switch that is off cancels its job.
- Without permission to notify nothing is checked or marked, so it can be granted later.
- A tap opens the update card in Settings, the month's Recap or the year's stories.
- `NoticeRules` (no `android.*`) holds the rules and has JUnit tests.

## Radio title and picture sharing

`AskeIcy.read` makes one short connection with `Icy-MetaData: 1`, reads up to the first metadata
block and closes. The web side asks every 30 s (60 s hidden), not with data saver, not for HLS,
and gives up on a station after three failures. `IcyParser` has JUnit tests.

`AskeNative.shareImage` writes the PNG to the app's cache (up to 8 MB) and opens Android's share
menu through the `FileProvider`, leaving Aske itself out.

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

| Permission                                                   | Why                                                                                                                                                                                  |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `INTERNET`                                                   | Streaming, Google Drive, your Cloudflare, radio catalogue, update check                                                                                                              |
| `ACCESS_NETWORK_STATE`                                       | Know when there is no internet, so downloads wait and carry on by themselves                                                                                                         |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`    | Keep playing with the screen off, with the playback notification                                                                                                                     |
| `WAKE_LOCK`                                                  | Keep CPU and Wi-Fi awake while (and only while) music plays                                                                                                                          |
| `FOREGROUND_SERVICE_DATA_SYNC`                               | Downloads go on after you leave the app                                                                                                                                              |
| `POST_NOTIFICATIONS`                                         | Show the progress and playback notifications, and the new-version and Recap ones. From Android 13 a card on the home screen explains it before Android asks                          |
| `RECEIVE_BOOT_COMPLETED`                                     | So the daily notification checks survive a restart of the phone (`JobScheduler` persisted jobs). The app has no boot receiver of its own                                             |
| `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`                       | Ask to be left out of battery saving, so downloads go on with the screen off                                                                                                         |
| `REQUEST_INSTALL_PACKAGES`                                   | In-app updates. Android still asks the user to confirm every installation                                                                                                            |
| `USE_EXACT_ALARM` (`SCHEDULE_EXACT_ALARM` up to Android 12L) | Study mode: ring the end-of-session chime on time, even with the screen off                                                                                                          |
| `FOREGROUND_SERVICE_SPECIAL_USE`                             | Study mode with allowed apps: the guard is a foreground service of type `specialUse`. Granted on install                                                                             |
| `PACKAGE_USAGE_STATS`                                        | Study mode with allowed apps: know which app is in front. The user turns it on in Settings ("Usage access")                                                                          |
| `SYSTEM_ALERT_WINDOW`                                        | Study mode with allowed apps: open Aske from the background (needed from Android 10). Nothing is drawn over other apps. The user turns it on in Settings ("Display over other apps") |

No contacts, location, microphone or storage-wide permission is requested. `allowBackup` is off so
the device token never ends up in a cloud backup. The last two permissions are only asked for when
the user chooses allowed apps for study mode. The `<queries>` block lets the app see the apps with
an icon, the home screen, the phone, the clock and the keyboards, without `QUERY_ALL_PACKAGES`.

## Study mode (`StudyLock` and `StudyGuard` plugins)

A session locks the phone in one of two ways. With no allowed apps the screen is pinned. With
allowed apps it is not: a guard brings Aske back when another app is opened
([ADR 0015](adr/0015-study-guard.md)). The allowed apps cannot be changed during a session, and if
the guard fails or stops the session goes on and a notice offers to pin the screen.

`StudyLock` (Java, with `StudyChimeReceiver` and `ChimePlayer`):

- `pin()` / `unpin()` call `startLockTask()` / `stopLockTask()` (screen pinning). Android shows
  its own "Pin app?" dialog; the app cannot skip it. If "App pinning" is off in Settings, the
  dialog may not appear on older Android (8), so `openPinSettings()` opens Security settings.
- `scheduleChime()` sets an exact alarm for the end of the session; `chimeNow()` plays the three
  bells unless JS already did (`lastChimedEndsAt`). This is why the app declares
  `USE_EXACT_ALARM` (and `SCHEDULE_EXACT_ALARM` up to API 32): the bell must ring on time with
  the screen off, and a normal alarm could be delayed by Doze.
- `setPortrait()` keeps the screen upright during a session.
- Limit: screen pinning is not a kiosk. The user can leave it holding Back and Overview, and some
  manufacturers change how incoming calls behave while pinned. The app's own exit asks for a
  30-second hold on purpose, to avoid leaving by accident.

### When the time is up

The music fades down over the last seconds, the chime rings three times, the volume comes back and
the lock is released. **The music keeps playing**; the background sound stops. Music the user had
paused stays paused, and a muted player is left as it is.

### The guard (allowed apps)

> **Not tested on a phone yet.** Only the rules (`GuardRules`, JUnit) have automated tests, and CI
> compiles the rest. Nothing below about the guard running on a real device is verified: see the
> table at the end of this section.

`StudyGuardService` is a foreground service with its own quiet notification and no time limit of
its type. Once a second, only with the screen on, it asks `UsageStatsManager` for the app in front.
A forbidden app that stays there for 0.8 s makes it open Aske, at most once every 4 s, and the web
page says which app it was.

- **Always allowed:** Aske, the home screen (the way to reach the allowed apps), the system UI,
  the keyboards, the phone and call screens, clock apps, permission dialogs, the file and photo
  pickers, the "open with" chooser and Google Play services.
- **Never allowed:** Settings, even if another rule would allow it.
- **Calls:** while there is a call (audio mode not normal, so internet calls count too), nobody is
  sent back.

It must never trap anyone, so it turns itself off:

| When                                                         | How                                                |
| ------------------------------------------------------------ | -------------------------------------------------- |
| The time is up                                               | Its own clock, and the chime alarm also stops it   |
| The user leaves early or the session ends                    | The web app stops it                               |
| A permission is taken away                                   | Checked every 5 s                                  |
| Aske is removed from recent apps, or the plugin is destroyed | `onTaskRemoved` / `handleOnDestroy`                |
| The process dies                                             | `START_NOT_STICKY`: Android does not bring it back |
| The phone restarts                                           | It does not start on boot (no boot receiver)       |
| Three returns in a row get no answer from the web page       | It gives up instead of opening Aske for ever       |

### Restricted settings

On Android 15 or later, an app installed from an APK may get "Restricted setting" when the user
tries to turn on either permission. The way through: try once, close the message, open Aske's app
page (the app has a button for it), tap the three dots and **Allow restricted settings**, then give
the permission again. Android has no reliable way to tell the app that this happened, so it shows
the steps when the user comes back from Settings without the permission.

### Zoom, rotation and jumps

A friend reported that the study screen misbehaved. The cause is **not confirmed**, so the change
covers the likely ones:

- **Zoom:** switched off in the web view (`MainActivity`, on top of what Capacitor already does).
  The system's large text is still respected, and Android's magnifier cannot be turned off by an app.
- **Rotation:** locked to portrait during a session only. Large screens ignore the lock since
  Android 16, so the screen must also work in landscape.
- **Jumps:** notices keep a fixed space, so the ring does not move when one appears.

### Known limits of the guard

- A video in a floating window is not detected, and an app in split screen only when touched.
- An allowed app that opens another one (camera, browser) sends the user back unless that one is
  allowed too.
- Removing Aske from recent apps turns the guard off, which also makes it easy to skip.
- Some Android versions delay opening an app for a few seconds after Home is pressed.
- Some brands (Xiaomi, for example) may ask for a permission of their own to open from the
  background, or close services. The guard should then stop after three tries (untested).

### To test on a phone

None of these has been run yet.

| Case                                                      | Expected                                                        |
| --------------------------------------------------------- | --------------------------------------------------------------- |
| 5-minute session with music, hands off                    | Music fades, chime, volume comes back, music goes on            |
| The same with the screen off                              | The same                                                        |
| The same with the music paused                            | The chime rings and the music stays paused                      |
| No apps chosen                                            | Android asks to pin the screen; no new permission is asked      |
| Give both permissions from scratch                        | The instructions are enough, also with "Restricted setting"     |
| Open two allowed apps, from Aske and from the home screen | They stay open                                                  |
| Open a forbidden app, from home and from a notification   | Back to Aske within about 2 s (longer after Home) with a notice |
| Open Settings                                             | Back to Aske                                                    |
| Get a normal call and a WhatsApp call                     | They can be answered and held                                   |
| The alarm clock rings during the session                  | It rings and can be turned off                                  |
| Attach a photo in an allowed app                          | The photo picker works                                          |
| Time runs out while in an allowed app                     | Chime, music goes on, any app can be opened                     |
| Leave by holding for 30 s                                 | The guard stops and its notification goes                       |
| Remove Aske from recents; another time, restart the phone | No app stays blocked; opening Aske, the session goes on         |
| Pinch, turn the phone and start several times             | No zoom, no rotation, no jumps                                  |
| Note model, Android version, text size and record a video | Enough to find the cause if it still misbehaves                 |
| Android 8 or 9, and a tablet in landscape                 | One permission only; the whole screen is visible                |

## To test by hand in v0.26.0

None of these has been run yet. The new crossfade is only tested with simulated players.

**Crossfade** (the main one), with the transition at 4 s and at 12 s, wearing headphones:

1. Listen to five changes in a row: no cut, echo or jump when the next song starts to come in.
2. Repeat with the screen off, over Bluetooth and with a download running.
3. Repeat with music on the phone, from Drive and from Cloudflare without a saved copy, also with
   poor signal.
4. Just before the mix: pause, skip, seek back and change the volume.
5. Get a call during the mix. Try with a suggested song as the next one, and on a slow phone.

**Saving a suggested song:** tap the bookmark with and without a playlist playing; choose a
playlist before the download ends; open the ⋮ menu at each stage; use airplane mode; close the app
halfway and come back; wait 15 minutes and go back to the song. With the library on the device, in
Drive and in Cloudflare.

**Study:** start with a song, with a queue, with radio, with the music paused and with nothing on.
Change the music halfway through a session.

**Sharing:** send a song and a playlist over WhatsApp and open them on another phone without Aske.
The new shared list page only shows after `npm run deploy:hub`.

## To test by hand in v0.27.0

None of these has been run yet: they need a phone or a car.

| Case                                                            | Expected                                                              |
| --------------------------------------------------------------- | --------------------------------------------------------------------- |
| Both notifications with the app closed, and after a restart     | They arrive within about a day, silent at night                       |
| The same with battery restrictions on                           | Note what happens: some brands stop the jobs                          |
| Tap each notification, with the app open and closed             | Update card, the month's Recap or the year's stories                  |
| Share the poster and a story to WhatsApp and Instagram          | The picture arrives whole and sharp                                   |
| Stories with music on a modest phone, over a song and the radio | Smooth, and what was playing carries on when leaving                  |
| Radio with the screen off, from Wi-Fi to data, after a call     | It reconnects by itself or says why not                               |
| A station that sends titles                                     | The title shows in the notification, lock screen and car              |
| Android Auto                                                    | Radio folder, previous and next between favourites, a station offline |

The home-screen widgets never show the radio: they keep the last song.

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

1. When it is opened or comes back to the front after 12 hours, once a day with the app closed for
   the notification, and from **Settings → App → Check for updates**, the app asks
   `api.github.com/repos/Ando144/aske-stream/releases/latest`.
2. If the release is newer than the installed version and has an `.apk`
   asset, a card shows on the home screen ("Later" hides it for 3 days) and in Settings.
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
bill stays at zero. Settings → My music and devices → Storage shows it, together with the songs on
the phone, the offline copies and the phone's free space.
