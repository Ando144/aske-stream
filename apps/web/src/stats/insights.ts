import {
  buildRecap,
  periodRange,
  shiftPeriod,
  type PlayRecord,
  type RecapPeriod,
  type RecapSummary,
} from './recap';

export interface TopAlbum {
  album: string;
  artist: string;
  plays: number;
  minutes: number;
}
export interface Insights {
  recap: RecapSummary; // tops of 25
  hours: number[]; // 24, minutes, local time
  weekdays: number[]; // 7, minutes, Monday first
  /** Days of the month, or the 12 months of the year. `key`: '2026-12-05' | '2026-12'. */
  series: { key: string; minutes: number }[];
  topAlbums: TopAlbum[]; // up to 25, records without album left out
  /** Per calendar day that counts: from the first record (or the start) to now (or the end). */
  averageMinutes: number;
  countedDays: number;
  /** Same number of days of the previous period; null if there is no history covering it. */
  previous: { minutes: number; changePct: number } | null;
  /** First listen ever inside the period; null without at least 30 days of earlier history. */
  discoveries: { tracks: number; artists: number; topArtist: string | null } | null;
  /** First record ever kept; null if there is none. */
  firstRecordAt: number | null;
  /** The history begins after the period does, so part of it is missing. */
  partial: boolean;
}

const TOP_SIZE = 25;
const DISCOVERY_HISTORY_DAYS = 30;
const DAY_MS = 86_400_000;

const toMinutes = (sec: number): number => Math.round(sec / 60);
const pad = (n: number): string => String(n).padStart(2, '0');
const sumSeconds = (records: PlayRecord[]): number =>
  records.reduce((total, r) => total + r.listenedSec, 0);

/** Local calendar day as an integer, so clock changes never add or drop one. */
function dayNumber(epochMs: number): number {
  const d = new Date(epochMs);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS;
}

function monthKey(epochMs: number): string {
  const d = new Date(epochMs);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

const dayKey = (epochMs: number): string =>
  `${monthKey(epochMs)}-${pad(new Date(epochMs).getDate())}`;

const artistKey = (r: PlayRecord): string => r.artist.trim().toLowerCase();
const trackKey = (r: PlayRecord): string => `${r.title.trim().toLowerCase()}|${artistKey(r)}`;

/** Months with some listen that was not skipped, oldest first. */
export function playMonthsOf(records: PlayRecord[]): string[] {
  const months = records.filter((r) => !r.skipped).map((r) => monthKey(r.startedAt));
  return [...new Set(months)].sort();
}

function clockOf(played: PlayRecord[]): { hours: number[]; weekdays: number[] } {
  const hours = Array<number>(24).fill(0);
  const weekdays = Array<number>(7).fill(0);
  for (const r of played) {
    const start = new Date(r.startedAt);
    hours[start.getHours()]! += r.listenedSec;
    // getDay() starts the week on Sunday; here it starts on Monday.
    weekdays[(start.getDay() + 6) % 7]! += r.listenedSec;
  }
  return { hours: hours.map(toMinutes), weekdays: weekdays.map(toMinutes) };
}

function seriesKeys(period: RecapPeriod): string[] {
  if (period.kind === 'year') {
    return Array.from({ length: 12 }, (_, i) => `${period.year}-${pad(i + 1)}`);
  }
  const length = new Date(period.year, period.month, 0).getDate();
  const month = `${period.year}-${pad(period.month)}`;
  return Array.from({ length }, (_, i) => `${month}-${pad(i + 1)}`);
}

function seriesOf(played: PlayRecord[], period: RecapPeriod): Insights['series'] {
  const keyOf = period.kind === 'year' ? monthKey : dayKey;
  const seconds = new Map<string, number>();
  for (const r of played) {
    const key = keyOf(r.startedAt);
    seconds.set(key, (seconds.get(key) ?? 0) + r.listenedSec);
  }
  return seriesKeys(period).map((key) => ({ key, minutes: toMinutes(seconds.get(key) ?? 0) }));
}

function topAlbumsOf(played: PlayRecord[]): TopAlbum[] {
  const albums = new Map<string, { album: string; artist: string; plays: number; sec: number }>();
  for (const r of played) {
    const name = r.album.trim();
    if (!name) continue;
    const key = `${name.toLowerCase()}|${artistKey(r)}`;
    const found = albums.get(key) ?? { album: r.album, artist: r.artist, plays: 0, sec: 0 };
    found.plays += 1;
    found.sec += r.listenedSec;
    albums.set(key, found);
  }
  return [...albums.values()]
    .sort((a, b) => b.plays - a.plays || b.sec - a.sec || a.album.localeCompare(b.album))
    .slice(0, TOP_SIZE)
    .map(({ album, artist, plays, sec }) => ({ album, artist, plays, minutes: toMinutes(sec) }));
}

function countedDaysOf(period: RecapPeriod, firstRecordAt: number | null, now: number): number {
  if (firstRecordAt === null) return 0;
  const { from, to } = periodRange(period);
  const start = Math.max(dayNumber(from), dayNumber(firstRecordAt));
  const end = Math.min(dayNumber(to) - 1, dayNumber(now));
  return Math.max(0, end - start + 1);
}

function previousOf(
  played: PlayRecord[],
  period: RecapPeriod,
  history: { firstRecordAt: number | null; countedDays: number; seconds: number },
): Insights['previous'] {
  const { firstRecordAt, countedDays, seconds } = history;
  const { from, to } = periodRange(shiftPeriod(period, -1));
  if (firstRecordAt === null || countedDays === 0) return null;
  if (dayNumber(firstRecordAt) > dayNumber(from)) return null;
  const start = new Date(from);
  const sameDays = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + countedDays,
  ).getTime();
  const until = Math.min(to, sameDays);
  const before = sumSeconds(played.filter((r) => r.startedAt >= from && r.startedAt < until));
  // Nothing to compare with: any percentage would be made up.
  if (before === 0) return null;
  return {
    minutes: toMinutes(before),
    changePct: Math.round(((seconds - before) / before) * 100),
  };
}

/** `played`: every listen not skipped up to the end of the period. */
function discoveriesOf(played: PlayRecord[], from: number): NonNullable<Insights['discoveries']> {
  const earlier = played.filter((r) => r.startedAt < from);
  const inside = played.filter((r) => r.startedAt >= from);
  const knownTracks = new Set(earlier.map(trackKey));
  const knownArtists = new Set(earlier.map(artistKey));
  const tracks = new Set(inside.map(trackKey).filter((key) => !knownTracks.has(key)));
  const fresh = inside.filter((r) => artistKey(r) && !knownArtists.has(artistKey(r)));
  const artists = new Set(fresh.map(artistKey));
  const top = topArtistOf(fresh);
  return { tracks: tracks.size, artists: artists.size, topArtist: top };
}

function topArtistOf(records: PlayRecord[]): string | null {
  const artists = new Map<string, { name: string; plays: number; sec: number }>();
  for (const r of records) {
    const found = artists.get(artistKey(r)) ?? { name: r.artist, plays: 0, sec: 0 };
    found.plays += 1;
    found.sec += r.listenedSec;
    artists.set(artistKey(r), found);
  }
  const [best] = [...artists.values()].sort(
    (a, b) => b.plays - a.plays || b.sec - a.sec || a.name.localeCompare(b.name),
  );
  return best?.name ?? null;
}

/** `records`: everything up to the end of the period, older ones included. */
export function buildInsights(records: PlayRecord[], period: RecapPeriod, now: number): Insights {
  const { from, to } = periodRange(period);
  const known = records.filter((r) => r.startedAt < to);
  const played = known.filter((r) => !r.skipped);
  const inside = played.filter((r) => r.startedAt >= from);
  const firstRecordAt = known.reduce<number | null>(
    (first, r) => (first === null || r.startedAt < first ? r.startedAt : first),
    null,
  );
  const seconds = sumSeconds(inside);
  const countedDays = countedDaysOf(period, firstRecordAt, now);
  const enoughHistory =
    firstRecordAt !== null && dayNumber(from) - dayNumber(firstRecordAt) >= DISCOVERY_HISTORY_DAYS;
  return {
    recap: buildRecap(known, period, TOP_SIZE),
    ...clockOf(inside),
    series: seriesOf(inside, period),
    topAlbums: topAlbumsOf(inside),
    averageMinutes: countedDays ? Math.round(seconds / 60 / countedDays) : 0,
    countedDays,
    previous: previousOf(played, period, { firstRecordAt, countedDays, seconds }),
    discoveries: enoughHistory ? discoveriesOf(played, from) : null,
    firstRecordAt,
    partial: firstRecordAt !== null && dayNumber(firstRecordAt) > dayNumber(from),
  };
}
