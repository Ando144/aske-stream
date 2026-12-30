import type { AdminUser } from '@aske/shared/telemetry';
import { buildUserDays } from './detailStats';
import type { InstallData, Period } from './overview';

function errorsByKind(data: InstallData, days: Set<string>): AdminUser['errors30d'] {
  const totals: AdminUser['errors30d'] = {};
  for (const row of data.errors) {
    if (days.has(row.day)) totals[row.kind] = (totals[row.kind] ?? 0) + row.count;
  }
  return totals;
}

function toUser(data: InstallData, period: Period, days: Set<string>): AdminUser {
  const { install, months } = data;
  const current = months.get(period.month);
  const previous = months.get(period.previousMonth);
  return {
    label: install.label,
    platform: install.platform,
    appVersion: install.version,
    firstSeen: install.firstSeen,
    lastSeen: install.lastSeen,
    minutes: { current: current?.minutes ?? 0, previous: previous?.minutes ?? 0 },
    plays: { current: current?.plays ?? 0, previous: previous?.plays ?? 0 },
    topTracks: current?.topTracks ?? [],
    topArtists: current?.topArtists ?? [],
    history: period.historyMonths.map((month) => ({
      month,
      minutes: months.get(month)?.minutes ?? 0,
      plays: months.get(month)?.plays ?? 0,
    })),
    errors30d: errorsByKind(data, days),
    profile: data.profile,
    habits: data.habits.get(period.month) ?? null,
    days: buildUserDays(data, period.detailDays),
  };
}

export function buildUsers(data: InstallData[], period: Period): AdminUser[] {
  const days = new Set(period.days);
  return data.map((d) => toUser(d, period, days)).sort((a, b) => a.label - b.label);
}
