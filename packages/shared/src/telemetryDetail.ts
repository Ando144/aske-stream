/** Data that is only sent after accepting the updated policy (day by day, successes, set-up). */

export const TELEMETRY_DETAIL_LIMITS = {
  /** Days in a report. */
  maxDays: 35,
  /** How far back a reported day may be. */
  maxDayAge: 40,
  /** Days are kept this long in the Hub. */
  keepDays: 90,
  maxDayMinutes: 1440,
  maxCount: 100_000,
  maxSongs: 1_000_000,
} as const;

/** One local day of listening. */
export interface TelemetryDay {
  /** 'YYYY-MM-DD', local day of the device. */
  day: string;
  minutes: number;
  plays: number;
  skipped: number;
  /** Minutes of plays that started offline. */
  offlineMinutes: number;
}

export type TelemetrySuccessKind = 'download' | 'save';
export const TELEMETRY_SUCCESS_KINDS: readonly TelemetrySuccessKind[] = ['download', 'save'];

/** How the app is set up; part of the profile. */
export interface TelemetrySetup {
  /** Songs with a copy in each place; one song can be in several. */
  songs: { device: number; drive: number; cloudflare: number };
  /** Songs that can be played without a connection. */
  offlineSongs: number;
  /** 0 = off. */
  crossfadeSeconds: number;
  mixes: boolean;
  /** "Learn what I like" is on. */
  learning: boolean;
}

export interface TelemetryDetail {
  /** Whole days, replaced in the Hub; without repeats. */
  days: TelemetryDay[];
  /** Since the last report. */
  successes: Partial<Record<TelemetrySuccessKind, number>>;
}

const LIMIT = TELEMETRY_DETAIL_LIMITS;
const DAY_MS = 24 * 3600 * 1000;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw);
}

function int(raw: unknown, max: number): number | null {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return null;
  return raw >= 0 && raw <= max ? raw : null;
}

/** A real date, not older than `maxDayAge` nor more than a day ahead (time zones). */
function isAcceptableDay(day: unknown, now: number): day is string {
  if (typeof day !== 'string' || !DAY_RE.test(day)) return false;
  const time = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day) return false;
  return time >= now - LIMIT.maxDayAge * DAY_MS && time <= now + DAY_MS;
}

function sanitizeDay(raw: unknown, now: number): TelemetryDay | null {
  if (!isRecord(raw) || !isAcceptableDay(raw.day, now)) return null;
  const minutes = int(raw.minutes, LIMIT.maxDayMinutes);
  const plays = int(raw.plays, LIMIT.maxCount);
  const skipped = int(raw.skipped, LIMIT.maxCount);
  const offlineMinutes = int(raw.offlineMinutes, LIMIT.maxDayMinutes);
  if (minutes === null || plays === null || skipped === null || offlineMinutes === null)
    return null;
  return { day: raw.day, minutes, plays, skipped, offlineMinutes };
}

function sanitizeSuccesses(raw: unknown): TelemetryDetail['successes'] | null {
  if (!isRecord(raw)) return null;
  const out: TelemetryDetail['successes'] = {};
  for (const kind of TELEMETRY_SUCCESS_KINDS) {
    if (!Object.hasOwn(raw, kind)) continue;
    const count = int(raw[kind], LIMIT.maxCount);
    if (count === null) return null;
    out[kind] = count;
  }
  return out;
}

export function sanitizeTelemetryDetail(raw: unknown, now: number): TelemetryDetail | null {
  if (!isRecord(raw) || !Array.isArray(raw.days) || raw.days.length > LIMIT.maxDays) return null;
  const days: TelemetryDay[] = [];
  for (const item of raw.days) {
    const day = sanitizeDay(item, now);
    if (!day || days.some((kept) => kept.day === day.day)) return null;
    days.push(day);
  }
  const successes = sanitizeSuccesses(raw.successes);
  return successes && { days, successes };
}

export function sanitizeTelemetrySetup(raw: unknown): TelemetrySetup | null {
  if (!isRecord(raw) || !isRecord(raw.songs)) return null;
  const device = int(raw.songs.device, LIMIT.maxSongs);
  const drive = int(raw.songs.drive, LIMIT.maxSongs);
  const cloudflare = int(raw.songs.cloudflare, LIMIT.maxSongs);
  const offlineSongs = int(raw.offlineSongs, LIMIT.maxSongs);
  const crossfadeSeconds = int(raw.crossfadeSeconds, 60);
  const { mixes, learning } = raw;
  if (device === null || drive === null || cloudflare === null) return null;
  if (offlineSongs === null || crossfadeSeconds === null) return null;
  if (typeof mixes !== 'boolean' || typeof learning !== 'boolean') return null;
  return { songs: { device, drive, cloudflare }, offlineSongs, crossfadeSeconds, mixes, learning };
}
