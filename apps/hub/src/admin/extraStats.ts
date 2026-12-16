import type { AdminCount, AdminHabits, AdminSpread, AdminStats } from '@aske/shared/telemetry';
import { TELEMETRY_FEATURES, type TelemetryFeature } from '@aske/shared/telemetryExtra';
import { countNames, sum, type InstallData, type Period } from './overview';

const TOP_MODELS = 15;

function sumColumns(rows: number[][], length: number): number[] {
  return Array.from({ length }, (_, i) => sum(rows.map((row) => row[i] ?? 0)));
}

export function buildHabitTotals(data: InstallData[], month: string): AdminHabits {
  const rows = data.flatMap((d) => d.habits.get(month) ?? []);
  const hours = sumColumns(
    rows.map((h) => h.hours),
    24,
  );
  const sessions = sum(rows.map((h) => h.sessions));
  const minutes = sum(hours);
  const offline = sum(rows.map((h) => h.offlineMinutes));
  return {
    reporting: rows.length,
    hours,
    weekdays: sumColumns(
      rows.map((h) => h.weekdays),
      7,
    ),
    sessions,
    avgSessionMinutes:
      sessions === 0 ? 0 : Math.round(sum(rows.map((h) => h.sessionMinutes)) / sessions),
    longestSessionMinutes: rows.reduce((max, h) => Math.max(max, h.longestSessionMinutes), 0),
    offlineShare: minutes === 0 ? 0 : Math.min(1, offline / minutes),
  };
}

function spreadOf(values: number[]): AdminSpread {
  if (values.length === 0) return { avg: 0, median: 0, max: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
  return {
    avg: Math.round((sum(sorted) / sorted.length) * 10) / 10,
    median,
    max: sorted[sorted.length - 1]!,
  };
}

function groupBucket(groups: number): string {
  if (groups <= 1) return String(groups);
  return groups <= 3 ? '2-3' : '4+';
}

export function buildLibrary(data: InstallData[]): AdminStats['library'] {
  const profiles = data.flatMap((d) => d.profile ?? []);
  return {
    reporting: profiles.length,
    tracks: spreadOf(profiles.map((p) => p.tracks)),
    playlists: spreadOf(profiles.map((p) => p.playlists)),
    homes: countNames(profiles.flatMap((p) => p.homes)),
    languages: countNames(profiles.map((p) => p.language)),
    groups: countNames(profiles.map((p) => groupBucket(p.groups))),
  };
}

export function buildDevices(data: InstallData[]): AdminStats['devices'] {
  const devices = data.flatMap((d) => d.profile?.device ?? []);
  const named = (names: string[]): AdminCount[] => countNames(names.filter((name) => name !== ''));
  return {
    os: named(devices.map((d) => d.os)),
    androidVersions: named(devices.filter((d) => d.os === 'android').map((d) => d.osVersion)),
    models: named(devices.map((d) => d.model)).slice(0, TOP_MODELS),
    browsers: named(devices.map((d) => d.browser)),
  };
}

export function buildFeatures(data: InstallData[], period: Period): AdminStats['features'] {
  const usesIn = (feature: TelemetryFeature, month: string) =>
    data.map((d) => d.habits.get(month)?.features[feature] ?? 0);
  return TELEMETRY_FEATURES.map((feature) => {
    const current = usesIn(feature, period.month);
    return {
      feature,
      uses: { current: sum(current), previous: sum(usesIn(feature, period.previousMonth)) },
      users: current.filter((uses) => uses > 0).length,
    };
  });
}

/** Adds the counts of the rows that share a key, most frequent first. */
function sumByKey<R extends { count: number }, T>(
  rows: R[],
  keyOf: (row: R) => string,
  pick: (row: R) => T,
): (T & { count: number })[] {
  const totals = new Map<string, T & { count: number }>();
  for (const row of rows) {
    const key = keyOf(row);
    totals.set(key, { ...pick(row), count: (totals.get(key)?.count ?? 0) + row.count });
  }
  return [...totals]
    .sort(([a, x], [b, y]) => y.count - x.count || a.localeCompare(b))
    .map(([, total]) => total);
}

export function buildErrors(data: InstallData[], period: Period): AdminStats['errors'] {
  const days = new Set(period.days);
  const rows = data.flatMap((d) => d.errors).filter((row) => days.has(row.day));
  const details = data.flatMap((d) => d.errorDetails).filter((row) => days.has(row.day));
  const byDay = new Map(period.days.map((day) => [day, { day, play: 0, download: 0, save: 0 }]));
  for (const row of rows) byDay.get(row.day)![row.kind] += row.count;
  return {
    byDay: [...byDay.values()],
    byVersion: sumByKey(
      rows,
      (row) => `${row.kind}|${row.version}`,
      (row) => ({ kind: row.kind, appVersion: row.version }),
    ),
    byCause: sumByKey(
      details,
      (row) => `${row.area}|${row.cause}`,
      (row) => ({ area: row.area, cause: row.cause }),
    ),
  };
}
