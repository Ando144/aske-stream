import type { MonthStats } from '@aske/shared/groups';
import type { AdminCompare, AdminCount, AdminStats } from '@aske/shared/telemetry';
import type { TelemetryHabits, TelemetryProfile } from '@aske/shared/telemetryExtra';
import type { DayRow, SuccessRow } from '../telemetry/detailRepo';
import type { TelemetryRepo } from '../telemetry/repo';

const DAY_MS = 24 * 3600 * 1000;
export const ERROR_DAYS = 30;

type Install = Awaited<ReturnType<TelemetryRepo['listInstalls']>>[number];
type ErrorRow = Awaited<ReturnType<TelemetryRepo['errorRowsSince']>>[number];
type ErrorDetailRow = Awaited<ReturnType<TelemetryRepo['errorDetailsSince']>>[number];

/** Everything an install has stored. Grouped by hash, so rows without an install never show up. */
export interface InstallData {
  install: Install;
  months: Map<string, MonthStats>;
  habits: Map<string, TelemetryHabits>;
  profile: TelemetryProfile | null;
  errors: ErrorRow[];
  errorDetails: ErrorDetailRow[];
  days: DayRow[];
  successes: SuccessRow[];
}

export interface Period {
  month: string;
  previousMonth: string;
  /** Oldest first; the last one is `month`. */
  historyMonths: string[];
  /** 30 UTC days, oldest first; the last one is today. */
  days: string[];
  previousDays: Set<string>;
  /** 90 UTC days, oldest first; the last one is today. */
  detailDays: string[];
  now: number;
}

export function dayKey(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function daysEndingAt(time: number, count: number): string[] {
  return Array.from({ length: count }, (_, i) => dayKey(time - (count - 1 - i) * DAY_MS));
}

export function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function countNames(names: string[]): AdminCount[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, installs]) => ({ name, installs }))
    .sort((a, b) => b.installs - a.installs || a.name.localeCompare(b.name));
}

function monthTotals(data: InstallData[], month: string) {
  const stats = data.flatMap((d) => d.months.get(month) ?? []);
  return {
    activeUsers: data.filter((d) => d.months.has(month) || d.habits.has(month)).length,
    newInstalls: data.filter((d) => dayKey(d.install.firstSeen).startsWith(month)).length,
    minutes: sum(stats.map((s) => s.minutes)),
    plays: sum(stats.map((s) => s.plays)),
  };
}

function errorsCompare(data: InstallData[], period: Period): AdminCompare {
  const current = new Set(period.days);
  const rows = data.flatMap((d) => d.errors);
  const totalIn = (days: Set<string>) =>
    sum(rows.filter((row) => days.has(row.day)).map((row) => row.count));
  return { current: totalIn(current), previous: totalIn(period.previousDays) };
}

export function buildOverview(data: InstallData[], period: Period): AdminStats['overview'] {
  const current = monthTotals(data, period.month);
  const previous = monthTotals(data, period.previousMonth);
  const compare = (key: keyof typeof current) => ({
    current: current[key],
    previous: previous[key],
  });
  const perActive = (totals: typeof current) =>
    totals.activeUsers === 0 ? 0 : Math.round(totals.minutes / totals.activeUsers);
  const activeWithin = (days: number) =>
    data.filter((d) => d.install.lastSeen >= period.now - days * DAY_MS).length;
  return {
    installs: data.length,
    extended: data.filter((d) => d.profile !== null).length,
    active7d: activeWithin(7),
    active30d: activeWithin(30),
    activeMonth: compare('activeUsers'),
    newInstalls: compare('newInstalls'),
    minutes: compare('minutes'),
    plays: compare('plays'),
    avgMinutesPerActive: { current: perActive(current), previous: perActive(previous) },
    errors30d: errorsCompare(data, period),
  };
}

export function buildTimeline(data: InstallData[], period: Period): AdminStats['timeline'] {
  return period.historyMonths.map((month) => ({ month, ...monthTotals(data, month) }));
}
