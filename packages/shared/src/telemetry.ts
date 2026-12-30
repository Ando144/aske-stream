import {
  isAcceptableMonth,
  sanitizeMonthStats,
  type MonthStats,
  type MonthTopArtist,
  type MonthTopTrack,
  type RankedArtist,
  type RankedTrack,
} from './groups';
import {
  sanitizeTelemetryExtra,
  type TelemetryErrorCause,
  type TelemetryExtra,
  type TelemetryFeature,
  type TelemetryHabits,
  type TelemetryProfile,
} from './telemetryExtra';
import type { TelemetryDay, TelemetrySetup, TelemetrySuccessKind } from './telemetryDetail';

export const TELEMETRY_LIMITS = {
  bodyMaxBytes: 32 * 1024,
  maxMonths: 2,
  maxErrorCount: 10_000,
  reportEveryMs: 20 * 3600 * 1000,
  /** Shorter wait when there are listens the last report did not include. */
  reportNewListensEveryMs: 15 * 60 * 1000,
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
  /** Only sent with the extended consent. */
  extra?: TelemetryExtra;
}

export interface AdminCompare {
  current: number;
  previous: number;
}
export interface AdminCount {
  name: string;
  installs: number;
}
export interface AdminSpread {
  avg: number;
  median: number;
  max: number;
}

/** Every AdminCount[] is ordered from most to fewest installs, then by name. */
export interface AdminUser {
  /** "User N": fixed number assigned on the first report, never reused. */
  label: number;
  platform: TelemetryPlatform;
  appVersion: string;
  firstSeen: number;
  lastSeen: number;
  /** Chosen month against the previous one. */
  minutes: AdminCompare;
  plays: AdminCompare;
  topTracks: MonthTopTrack[];
  topArtists: MonthTopArtist[];
  /** 6 months, oldest first. */
  history: { month: string; minutes: number; plays: number }[];
  errors30d: Partial<Record<TelemetryErrorKind, number>>;
  /** null = no extended consent. */
  profile: TelemetryProfile | null;
  /** Of the chosen month. */
  habits: TelemetryHabits | null;
  /** 90 days, oldest first; null = has not accepted the detailed data. */
  days: TelemetryDay[] | null;
}

export interface AdminHabits {
  /** Installs with habits that month. */
  reporting: number;
  hours: number[];
  weekdays: number[];
  sessions: number;
  avgSessionMinutes: number;
  longestSessionMinutes: number;
  /** 0..1 (offlineMinutes / minutes in hours). */
  offlineShare: number;
}

export interface AdminStats {
  month: string;
  previousMonth: string;
  generatedAt: number;
  overview: {
    installs: number;
    /** Installs with a profile. */
    extended: number;
    active7d: number;
    active30d: number;
    /** With a row in telemetry_months or telemetry_habits that month. */
    activeMonth: AdminCompare;
    /** firstSeen within the UTC month. */
    newInstalls: AdminCompare;
    minutes: AdminCompare;
    plays: AdminCompare;
    avgMinutesPerActive: AdminCompare;
    /** Last 30 days against the 30 before. */
    errors30d: AdminCompare;
  };
  /** 6 months. */
  timeline: {
    month: string;
    activeUsers: number;
    newInstalls: number;
    minutes: number;
    plays: number;
  }[];
  byVersion: AdminCount[];
  byPlatform: AdminCount[];
  music: { topTracks: RankedTrack[]; topArtists: RankedArtist[]; habits: AdminHabits };
  library: {
    reporting: number;
    tracks: AdminSpread;
    playlists: AdminSpread;
    homes: AdminCount[];
    languages: AdminCount[];
    /** Buckets '0', '1', '2-3', '4+'. */
    groups: AdminCount[];
  };
  devices: {
    os: AdminCount[];
    androidVersions: AdminCount[];
    /** Top 15. */
    models: AdminCount[];
    browsers: AdminCount[];
  };
  /** In TELEMETRY_FEATURES order. */
  features: { feature: TelemetryFeature; uses: AdminCompare; users: number }[];
  errors: {
    /** 30 days, zero-filled. */
    byDay: { day: string; play: number; download: number; save: number }[];
    /** Last 30 days. */
    byVersion: { kind: TelemetryErrorKind; appVersion: string; count: number }[];
    /** Last 30 days. */
    byCause: { area: TelemetryErrorKind; cause: TelemetryErrorCause; count: number }[];
  };
  /** 90 days, zero-filled, only from people who accepted the detailed data. */
  daily: { day: string; minutes: number; listeners: number }[];
  /** Last 30 days, newest version first. */
  success: { kind: TelemetrySuccessKind; appVersion: string; ok: number; failed: number }[];
  /** People, of the `reporting` ones. */
  firstSteps: {
    reporting: number;
    songs: number;
    playlists: number;
    listened: number;
    cameBack: number;
  };
  setup: {
    reporting: number;
    songs: TelemetrySetup['songs'];
    /** People with each of these on. */
    offline: number;
    crossfade: number;
    mixes: number;
    learning: number;
  };
  /** Ordered by label. */
  users: AdminUser[];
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
  const report: TelemetryReport = { appVersion, platform, months, errors };
  if (raw.extra === undefined) return report;
  // A bad extra must not cost the basic report.
  const extra = sanitizeTelemetryExtra(raw.extra, now);
  return extra ? { ...report, extra } : report;
}
