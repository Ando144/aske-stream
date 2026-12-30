import type { AdminStats, AdminUser } from '@aske/shared/telemetry';
import {
  TELEMETRY_SUCCESS_KINDS,
  type TelemetrySetup,
  type TelemetrySuccessKind,
} from '@aske/shared/telemetryDetail';
import { sum, type InstallData } from './overview';

/** Every day of the axis, with zeros where nothing was listened to; null without permission. */
export function buildUserDays(data: InstallData, axis: string[]): AdminUser['days'] {
  if (!data.profile?.setup && data.days.length === 0) return null;
  const byDay = new Map(data.days.map((d) => [d.day, d]));
  return axis.map((day) => {
    const row = byDay.get(day);
    return {
      day,
      minutes: row?.minutes ?? 0,
      plays: row?.plays ?? 0,
      skipped: row?.skipped ?? 0,
      offlineMinutes: row?.offlineMinutes ?? 0,
    };
  });
}

export function buildDaily(data: InstallData[], axis: string[]): AdminStats['daily'] {
  const byDay = new Map(axis.map((day) => [day, { day, minutes: 0, listeners: 0 }]));
  for (const row of data.flatMap((d) => d.days)) {
    const total = byDay.get(row.day);
    if (!total || row.minutes + row.plays === 0) continue;
    total.minutes += row.minutes;
    total.listeners += 1;
  }
  return [...byDay.values()];
}

/** First day with detailed data: failures from before it have no successes to compare with. */
function detailSince(data: InstallData): string | null {
  const known = [...data.days, ...data.successes].map((row) => row.day).sort();
  return known[0] ?? null;
}

/** Only installs that report successes: the failures of the rest have nothing to compare with. */
export function buildSuccess(data: InstallData[], days: Set<string>): AdminStats['success'] {
  const totals = new Map<string, AdminStats['success'][number]>();
  const add = (
    kind: TelemetrySuccessKind,
    appVersion: string,
    field: 'ok' | 'failed',
    n: number,
  ) => {
    const key = `${kind}|${appVersion}`;
    const row = totals.get(key) ?? { kind, appVersion, ok: 0, failed: 0 };
    row[field] += n;
    totals.set(key, row);
  };
  for (const install of data.filter((d) => d.profile?.setup)) {
    const since = detailSince(install);
    if (since === null) continue;
    const recent = install.successes.filter((row) => days.has(row.day));
    for (const row of recent) add(row.kind, row.version, 'ok', row.count);
    for (const row of install.errors) {
      const kind = TELEMETRY_SUCCESS_KINDS.find((k) => k === row.kind);
      if (kind && row.day >= since && days.has(row.day))
        add(kind, row.version, 'failed', row.count);
    }
  }
  return [...totals.values()].sort(
    (a, b) =>
      b.appVersion.localeCompare(a.appVersion, 'en', { numeric: true }) ||
      a.kind.localeCompare(b.kind),
  );
}

/** How far people get. Everyone here accepted the detailed data and has a profile. */
export function buildFirstSteps(data: InstallData[]): AdminStats['firstSteps'] {
  const people = data.filter((d) => d.profile?.setup);
  const listenedDays = (d: InstallData) => d.days.filter((day) => day.plays > 0).length;
  const count = (test: (d: InstallData) => boolean) => people.filter(test).length;
  return {
    reporting: people.length,
    songs: count((d) => d.profile!.tracks > 0),
    playlists: count((d) => d.profile!.playlists > 0),
    listened: count((d) => listenedDays(d) >= 1),
    cameBack: count((d) => listenedDays(d) >= 2),
  };
}

export function buildSetup(data: InstallData[]): AdminStats['setup'] {
  const setups = data.flatMap((d) => d.profile?.setup ?? []);
  const total = (read: (s: TelemetrySetup) => number) => sum(setups.map(read));
  const people = (test: (s: TelemetrySetup) => boolean) => setups.filter(test).length;
  return {
    reporting: setups.length,
    songs: {
      device: total((s) => s.songs.device),
      drive: total((s) => s.songs.drive),
      cloudflare: total((s) => s.songs.cloudflare),
    },
    offline: people((s) => s.offlineSongs > 0),
    crossfade: people((s) => s.crossfadeSeconds > 0),
    mixes: people((s) => s.mixes),
    learning: people((s) => s.learning),
  };
}
