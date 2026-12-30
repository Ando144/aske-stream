import { shiftMonthKey, type MonthStats } from '@aske/shared/groups';
import type { AdminStats } from '@aske/shared/telemetry';
import { TELEMETRY_DETAIL_LIMITS } from '@aske/shared/telemetryDetail';
import { buildGroupRanking } from '../groups/ranking';
import type { TelemetryRepo } from '../telemetry/repo';
import { buildDaily, buildFirstSteps, buildSetup, buildSuccess } from './detailStats';
import {
  buildDevices,
  buildErrors,
  buildFeatures,
  buildHabitTotals,
  buildLibrary,
} from './extraStats';
import {
  buildOverview,
  buildTimeline,
  countNames,
  daysEndingAt,
  ERROR_DAYS,
  type InstallData,
  type Period,
} from './overview';
import { buildUsers } from './users';

const TOP_SIZE = 20;
const HISTORY_MONTHS = 6;

function periodOf(month: string, now: number): Period {
  const days = daysEndingAt(now, 2 * ERROR_DAYS);
  return {
    month,
    previousMonth: shiftMonthKey(month, -1),
    historyMonths: Array.from({ length: HISTORY_MONTHS }, (_, i) =>
      shiftMonthKey(month, i + 1 - HISTORY_MONTHS),
    ),
    days: days.slice(ERROR_DAYS),
    previousDays: new Set(days.slice(0, ERROR_DAYS)),
    detailDays: daysEndingAt(now, TELEMETRY_DETAIL_LIMITS.keepDays),
    now,
  };
}

/**
 * Grouped by install hash, never by label. Rows whose install no longer exists (a report can race
 * with an erase) are left out.
 */
async function loadInstalls(repo: TelemetryRepo, period: Period): Promise<InstallData[]> {
  const firstMonth = period.historyMonths[0]!;
  const [firstDay] = period.previousDays;
  const [installs, months, habits, profiles, errors, details, days, successes] = await Promise.all([
    repo.listInstalls(),
    repo.monthsSince(firstMonth),
    repo.habitsSince(firstMonth),
    repo.listProfiles(),
    repo.errorRowsSince(firstDay!),
    repo.errorDetailsSince(firstDay!),
    repo.daysSince(period.detailDays[0]!),
    repo.successesSince(period.days[0]!),
  ]);
  const byHash = new Map<string, InstallData>(
    installs.map((install) => [
      install.hash,
      {
        install,
        months: new Map(),
        habits: new Map(),
        profile: null,
        errors: [],
        errorDetails: [],
        days: [],
        successes: [],
      },
    ]),
  );
  for (const row of months) {
    byHash.get(row.hash)?.months.set(row.month, JSON.parse(row.statsJson) as MonthStats);
  }
  for (const row of habits) byHash.get(row.hash)?.habits.set(row.habits.month, row.habits);
  for (const row of profiles) {
    const data = byHash.get(row.hash);
    if (data) data.profile = row.profile;
  }
  for (const row of errors) byHash.get(row.hash)?.errors.push(row);
  for (const row of details) byHash.get(row.hash)?.errorDetails.push(row);
  for (const row of days) byHash.get(row.hash)?.days.push(row);
  for (const row of successes) byHash.get(row.hash)?.successes.push(row);
  return [...byHash.values()];
}

function buildMusic(data: InstallData[], month: string): AdminStats['music'] {
  const ranking = buildGroupRanking(
    data.flatMap((d) => d.months.get(month) ?? []),
    TOP_SIZE,
  );
  return {
    topTracks: ranking.tracks,
    topArtists: ranking.artists,
    habits: buildHabitTotals(data, month),
  };
}

export async function buildAdminStats(
  repo: TelemetryRepo,
  month: string,
  now: number,
): Promise<AdminStats> {
  const period = periodOf(month, now);
  const data = await loadInstalls(repo, period);
  return {
    month,
    previousMonth: period.previousMonth,
    generatedAt: now,
    overview: buildOverview(data, period),
    timeline: buildTimeline(data, period),
    byVersion: countNames(data.map((d) => d.install.version)),
    byPlatform: countNames(data.map((d) => d.install.platform)),
    music: buildMusic(data, month),
    library: buildLibrary(data),
    devices: buildDevices(data),
    features: buildFeatures(data, period),
    errors: buildErrors(data, period),
    daily: buildDaily(data, period.detailDays),
    success: buildSuccess(data, new Set(period.days)),
    firstSteps: buildFirstSteps(data),
    setup: buildSetup(data),
    users: buildUsers(data, period),
  };
}
