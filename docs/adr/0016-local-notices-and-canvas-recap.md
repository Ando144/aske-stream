# 0016 — Notifications scheduled on the phone and Recap pictures drawn on canvas

**Status:** accepted

**Introduced in:** phase 23

## Context

People did not update, and turning the Recap on gave little back. The app has no accounts, the Hub
receives nothing it does not need, and the listening history lives in IndexedDB on each device.
The Recap should be shareable as a picture.

## Options

For the notifications:

- **Push from a server (FCM)** — on time, but needs Google's messaging service, a token per phone
  kept on the Hub and someone sending.
- **WorkManager** — the usual library for periodic work; one more dependency.
- **`JobScheduler`** — part of Android since before version 8, which the app already requires.

For the pictures:

- **HTML screens captured as an image** — needs a capture library, and what is shared may differ
  from what is seen.
- **Draw on `<canvas>`** — the same function draws the screen and the file.

## Decision

Two daily `JobScheduler` jobs (new version, Recap ready). The web app leaves them a configuration
with the switches, the months with music and the translated texts, because Java cannot read
IndexedDB.

The monthly poster and the yearly stories are drawn on `<canvas>`; a story receives the progress of
its animation, and sharing draws it with progress 1. Bars are our own SVG, and the Anton font is in
the repository with its licence: no new dependency.

## Consequences

Notifications have no exact time, some brands stop the jobs when the battery is restricted, and
they only work from the version that includes them onwards. The rules for when a Recap is ready
exist twice (`stats/ready.ts` and `NoticeRules.java`) and must be kept alike. Text in the pictures
is laid out by our own code. Nothing of it has been tested on a phone yet.
