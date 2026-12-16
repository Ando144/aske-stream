import {
  isAcceptableMonth,
  sanitizeMonthStats,
  type MonthStats,
  type MonthTopArtist,
  type MonthTopTrack,
  type RankedArtist,
  type RankedTrack,
} from './groups';

export const TELEMETRY_LIMITS = {
  bodyMaxBytes: 32 * 1024,
  maxMonths: 2,
  maxErrorCount: 10_000,
  reportEveryMs: 20 * 3600 * 1000,
  keepMonths: 13,
  errorsKeepDays: 90,
  maxInstalls: 5000,
  newInstallsPerIpDay: 5,
  versionMax: 20,
} as const;

export type TelemetryErrorKind = 'play' | 'download' | 'save';
export type TelemetryPlatform = 'android' | 'web';

export interface TelemetryReport {
  appVersion: string;
  platform: TelemetryPlatform;
  /** Current month and, if it changed since the last report, the previous one. */
  months: MonthStats[];
  /** Failures since the last report. */
  errors: Partial<Record<TelemetryErrorKind, number>>;
}

export interface AdminUser {
  /** "User N": fixed number assigned on the first report. */
  label: number;
  platform: TelemetryPlatform;
  appVersion: string;
  firstSeen: number;
  lastSeen: number;
  minutes: number;
  plays: number;
  topTracks: MonthTopTrack[];
  topArtists: MonthTopArtist[];
  /** Last 6 months. */
  history: { month: string; minutes: number }[];
}

export interface AdminStats {
  month: string;
  generatedAt: number;
  totals: {
    installs: number;
    active7d: number;
    active30d: number;
    minutes: number;
    plays: number;
    byVersion: { version: string; installs: number }[];
    byPlatform: { platform: TelemetryPlatform; installs: number }[];
  };
  /** Top 20 of the month across everyone. */
  topTracks: RankedTrack[];
  topArtists: RankedArtist[];
  /** Ordered by label. */
  users: AdminUser[];
  /** Last 30 days. */
  errors: { kind: TelemetryErrorKind; appVersion: string; count: number }[];
}

const VERSION_RE = /^\d+\.\d+\.\d+(-[\w.]+)?$/;
const ERROR_KINDS: readonly string[] = ['play', 'download', 'save'];

function isRecord(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw);
}

function sanitizeMonths(raw: unknown, now: number): MonthStats[] | null {
  if (!Array.isArray(raw) || raw.length > TELEMETRY_LIMITS.maxMonths) return null;
  const out: MonthStats[] = [];
  for (const item of raw) {
    const stats = sanitizeMonthStats(item);
    if (!stats || !isAcceptableMonth(stats.month, now)) return null;
    if (out.some((kept) => kept.month === stats.month)) return null;
    out.push(stats);
  }
  return out;
}

function sanitizeErrors(raw: unknown): TelemetryReport['errors'] | null {
  if (!isRecord(raw)) return null;
  const out: TelemetryReport['errors'] = {};
  for (const [kind, count] of Object.entries(raw)) {
    if (!ERROR_KINDS.includes(kind)) return null;
    if (typeof count !== 'number' || !Number.isInteger(count)) return null;
    if (count < 0 || count > TELEMETRY_LIMITS.maxErrorCount) return null;
    out[kind as TelemetryErrorKind] = count;
  }
  return out;
}

/** The report with only known fields and trimmed texts; null if anything is unacceptable. */
export function sanitizeTelemetryReport(raw: unknown, now: number): TelemetryReport | null {
  if (!isRecord(raw)) return null;
  const { appVersion, platform } = raw;
  if (typeof appVersion !== 'string' || appVersion.length > TELEMETRY_LIMITS.versionMax)
    return null;
  if (!VERSION_RE.test(appVersion)) return null;
  if (platform !== 'android' && platform !== 'web') return null;
  const months = sanitizeMonths(raw.months, now);
  const errors = sanitizeErrors(raw.errors);
  if (!months || !errors) return null;
  return { appVersion, platform, months, errors };
}
