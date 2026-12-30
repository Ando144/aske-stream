import {
  TELEMETRY_DETAIL_LIMITS as LIMIT,
  TELEMETRY_SUCCESS_KINDS,
  type TelemetryDay,
  type TelemetryDetail,
  type TelemetrySuccessKind,
} from '@aske/shared/telemetryDetail';
import { loadValue, savePref } from '../lib/storage';
import type { PlayRecord } from '../stats/recap';
import { detailAllowed } from '../stores/stats';

type Successes = TelemetryDetail['successes'];

const KEY = 'telemetry-successes';
const toMinutes = (sec: number) => Math.min(LIMIT.maxDayMinutes, Math.round(sec / 60));

function localDay(time: number): string {
  const d = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Start of the first day to send. Days are replaced whole in the Hub, so the one before the last
 * report goes again: a listen from around midnight may have ended after it.
 */
export function detailFrom(lastReport: number | null, now: number): number {
  const today = new Date(now);
  const startOf = (back: number, from: Date) =>
    new Date(from.getFullYear(), from.getMonth(), from.getDate() - back).getTime();
  const oldest = startOf(LIMIT.maxDays - 1, today);
  return lastReport === null ? oldest : Math.max(oldest, startOf(1, new Date(lastReport)));
}

/** Totals of each local day with something listened to or skipped. */
export function buildDays(records: PlayRecord[]): TelemetryDay[] {
  const byDay = new Map<
    string,
    { sec: number; offlineSec: number; plays: number; skips: number }
  >();
  for (const r of records) {
    const day = localDay(r.startedAt);
    const total = byDay.get(day) ?? { sec: 0, offlineSec: 0, plays: 0, skips: 0 };
    byDay.set(day, total);
    if (r.skipped) {
      total.skips += 1;
      continue;
    }
    total.plays += 1;
    total.sec += r.listenedSec;
    if (r.offline) total.offlineSec += r.listenedSec;
  }
  return [...byDay]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-LIMIT.maxDays)
    .map(([day, total]) => ({
      day,
      minutes: toMinutes(total.sec),
      plays: total.plays,
      skipped: total.skips,
      offlineMinutes: toMinutes(total.offlineSec),
    }));
}

function readSuccesses(): Successes {
  const saved = loadValue<Record<string, unknown> | null>(KEY, null);
  const out: Successes = {};
  for (const kind of TELEMETRY_SUCCESS_KINDS) {
    const count = saved?.[kind];
    if (typeof count !== 'number' || !Number.isInteger(count) || count <= 0) continue;
    out[kind] = Math.min(count, LIMIT.maxCount);
  }
  return out;
}

/** Counts one download or save that went well; nothing without permission. */
export function countSuccess(kind: TelemetrySuccessKind): void {
  if (detailAllowed()) restoreSuccesses({ [kind]: 1 });
}

/** Returns the pending counts and sets them to zero. */
export function takeSuccesses(): Successes {
  const counts = readSuccesses();
  savePref(KEY, {});
  return counts;
}

/** Adds counts back, on top of whatever ended meanwhile. */
export function restoreSuccesses(counts: Successes): void {
  const merged = readSuccesses();
  for (const kind of TELEMETRY_SUCCESS_KINDS) {
    const more = counts[kind];
    if (more) merged[kind] = Math.min((merged[kind] ?? 0) + more, LIMIT.maxCount);
  }
  savePref(KEY, merged);
}
