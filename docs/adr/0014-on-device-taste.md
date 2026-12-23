# 0014 — Taste is learnt on the device, with its own permission

**Status:** accepted

**Introduced in:** phase 19

## Context

Similar songs and the daily and weekly mixes are better if the app knows what the user finishes,
skips and keeps. That is personal data, and the statistics permission
([0013](0013-opt-in-listening-stats.md)) also sends an anonymous report to the Hub.

## Options

- **Reuse the statistics history and its permission** — rejected: nobody should have to send
  statistics to get better suggestions, and each permission must be revocable on its own.
- **Learn on a server** — needs identifiers and a database of habits, and more infrastructure.
- **Learn on the device, with its own permission** — nothing to send.

For the measure of a listen:

- **Minutes listened** — favours long songs: skipping a ten-minute song early can add more than
  finishing a short one.
- **Share of the song listened to** — comparable between songs.

## Decision

Learning happens only on the device, in its own IndexedDB store (`taste`), with its own permission,
off until accepted. Each record keeps the share of the song really listened to, not minutes. The
statistics history is not read to learn taste, nor the other way round. Records last 180 days and
turning the permission off deletes them.

The list of suggested songs that already played (up to 500) is kept with or without permission. It
only avoids repeating them, never leaves the device and is not used to learn.

## Consequences

Taste is per device and is lost on reinstall. The weights are a starting point that can only be
tuned with real use. Similar songs and mixes still ask YouTube for songs related to some of the
user's. Details: [PRIVACY.md](../PRIVACY.md).
