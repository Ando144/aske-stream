# 0015 — Allowed apps in study mode are watched with usage access

**Status:** accepted

**Introduced in:** phase 21

## Context

Study mode pins the screen, so no other app can be used. Some people need one or two to study. The
app is installed from an APK on personal phones, and whatever replaces pinning must never leave
someone locked out of their phone.

## Options

- **Usage access plus "display over other apps"** — the first says which app is in front, the
  second lets Aske open itself from the background. Two permissions, both given by hand. It reacts
  after the other app has opened; it does not stop it from opening.
- **Accessibility service** — a single permission, but it lets the app read everything on screen,
  and Android already restricts it from version 13 for apps installed from an APK.
- **Kiosk mode (`setLockTaskPackages`)** — a real allow list, but it requires the app to be the
  device owner, which means setting up the phone from scratch or with a computer.
- **VPN** — can cut the network of other apps, not stop them from being used, and takes the only
  VPN slot.
- **Blocking notifications** — hides distractions but does not stop anyone opening an app.

For the service that watches: the music service belongs to a library and stops when nothing is
loaded, and the download service is `dataSync`, with a six-hour limit.

## Decision

Usage access (`PACKAGE_USAGE_STATS`, read with `UsageStatsManager.queryEvents`) and "display over
other apps" (`SYSTEM_ALERT_WINDOW`, not needed on Android 8 and 9), in our own foreground service of
type `specialUse` (`FOREGROUND_SERVICE_SPECIAL_USE`).

It is optional: with no apps chosen the screen is pinned as before and nothing new is asked for.
The guard never traps: it stops when the time is up, without a permission, when Aske is removed from
recent apps, when its process dies and after three returns with no answer, and nothing starts it on
boot. The app in front stays in memory; only the chosen list is saved, on the phone.

## Consequences

It is a help to focus, not a lock, and can be skipped. Some phones may delay or block the return.
It has not been tested on a phone yet; CI only compiles it and runs the rules' unit tests. Details
and limits: [android.md](../android.md); data: [PRIVACY.md](../PRIVACY.md).
