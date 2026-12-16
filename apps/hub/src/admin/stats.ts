import { shiftMonthKey, type MonthStats } from '@aske/shared/groups';
import type { AdminStats, AdminUser } from '@aske/shared/telemetry';
import { buildGroupRanking } from '../groups/ranking';
import type { TelemetryRepo } from '../telemetry/repo';

const DAY_MS = 24 * 3600 * 1000;
const TOP_SIZE = 20;
const HISTORY_MONTHS = 6;
const ERROR_DAYS = 30;

type Install = Awaited<ReturnType<TelemetryRepo['listInstalls']>>[number];
type MonthRow = Awaited<ReturnType<TelemetryRepo['monthsSince']>>[number];
type ErrorRow = Awaited<ReturnType<TelemetryRepo['errorsSince']>>[number];

/**
 * Stats by month, grouped by install hash. Never by label: the label of an erased install can be
 * given to a new one. Rows whose install no longer exists are left out.
 */
function groupByInstall(installs: Install[], rows: MonthRow[]) {
  const byHash = new Map(installs.map((i) => [i.hash, new Map<string, MonthStats>()]));
  for (const row of rows) {
    byHash.get(row.hash)?.set(row.month, JSON.parse(row.statsJson) as MonthStats);
  }
  return byHash;
}

function toUser(
  install: Install,
  months: Map<string, MonthStats>,
  historyMonths: string[],
): AdminUser {
  const current = months.get(historyMonths[historyMonths.length - 1]!);
  return {
    label: install.label,
    platform: install.platform,
    appVersion: install.version,
    firstSeen: install.firstSeen,
    lastSeen: install.lastSeen,
    minutes: current?.minutes ?? 0,
    plays: current?.plays ?? 0,
    topTracks: current?.topTracks ?? [],
    topArtists: current?.topArtists ?? [],
    history: historyMonths.map((month) => ({ month, minutes: months.get(month)?.minutes ?? 0 })),
  };
}

function countBy<K extends string>(values: K[]): [K, number][] {
  const counts = new Map<K, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort(([a, na], [b, nb]) => nb - na || a.localeCompare(b));
}

function totalsOf(users: AdminUser[], now: number): AdminStats['totals'] {
  const activeWithin = (days: number) => users.filter((u) => u.lastSeen >= now - days * DAY_MS);
  return {
    installs: users.length,
    active7d: activeWithin(7).length,
    active30d: activeWithin(30).length,
    minutes: users.reduce((sum, u) => sum + u.minutes, 0),
    plays: users.reduce((sum, u) => sum + u.plays, 0),
    byVersion: countBy(users.map((u) => u.appVersion)).map(([version, installs]) => ({
      version,
      installs,
    })),
    byPlatform: countBy(users.map((u) => u.platform)).map(([platform, installs]) => ({
      platform,
      installs,
    })),
  };
}

function assembleAdminStats(
  rows: { installs: Install[]; months: MonthRow[]; errors: ErrorRow[] },
  historyMonths: string[],
  now: number,
): AdminStats {
  const month = historyMonths[historyMonths.length - 1]!;
  const byHash = groupByInstall(rows.installs, rows.months);
  const users = rows.installs
    .map((install) => toUser(install, byHash.get(install.hash)!, historyMonths))
    .sort((a, b) => a.label - b.label);
  const monthStats = [...byHash.values()].flatMap((months) => months.get(month) ?? []);
  const ranking = buildGroupRanking(monthStats, TOP_SIZE);
  return {
    month,
    generatedAt: now,
    totals: totalsOf(users, now),
    topTracks: ranking.tracks,
    topArtists: ranking.artists,
    users,
    errors: rows.errors.map(({ kind, version, count }) => ({ kind, appVersion: version, count })),
  };
}

export async function buildAdminStats(
  repo: TelemetryRepo,
  month: string,
  now: number,
): Promise<AdminStats> {
  const historyMonths = Array.from({ length: HISTORY_MONTHS }, (_, i) =>
    shiftMonthKey(month, i + 1 - HISTORY_MONTHS),
  );
  const firstErrorDay = new Date(now - (ERROR_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  const [installs, months, errors] = await Promise.all([
    repo.listInstalls(),
    repo.monthsSince(historyMonths[0]!),
    repo.errorsSince(firstErrorDay),
  ]);
  return assembleAdminStats({ installs, months, errors }, historyMonths, now);
}
