import { isAcceptableMonth } from './groups';
import type { TelemetryErrorKind } from './telemetry';
import {
  sanitizeTelemetryDetail,
  sanitizeTelemetrySetup,
  type TelemetryDetail,
  type TelemetrySetup,
} from './telemetryDetail';

export const TELEMETRY_EXTRA_LIMITS = {
  maxErrorDetails: 10, // entries per report
  maxCount: 100_000, // ceiling of any counter
  maxMonthMinutes: 44_640, // 31 * 24 * 60
  maxTracks: 1_000_000,
  maxPlaylists: 100_000,
  maxGroups: 10,
  textMax: 40,
  sessionGapMs: 10 * 60 * 1000, // gap that separates two sessions
} as const;

export type TelemetryFeature =
  | 'radio'
  | 'podcast'
  | 'jam_host'
  | 'jam_join'
  | 'study'
  | 'youtube_download'
  | TelemetryDetailFeature;
/** Only counted after accepting the updated policy. */
export type TelemetryDetailFeature =
  'similar' | 'similar_saved' | 'mix' | 'share' | 'widget' | 'android_auto';
export const TELEMETRY_DETAIL_FEATURES: readonly TelemetryDetailFeature[] = [
  'similar',
  'similar_saved',
  'mix',
  'share',
  'widget',
  'android_auto',
];
export const TELEMETRY_FEATURES: readonly TelemetryFeature[] = [
  'radio',
  'podcast',
  'jam_host',
  'jam_join',
  'study',
  'youtube_download',
  ...TELEMETRY_DETAIL_FEATURES,
];
export type TelemetryErrorCause =
  | 'offline'
  | 'network'
  | 'auth'
  | 'not_found'
  | 'storage_full'
  | 'format'
  | 'youtube_changed'
  | 'other';
export const TELEMETRY_ERROR_CAUSES: readonly TelemetryErrorCause[] = [
  'offline',
  'network',
  'auth',
  'not_found',
  'storage_full',
  'format',
  'youtube_changed',
  'other',
];
export type TelemetryHome = 'device' | 'drive' | 'cloudflare';
export type TelemetryLanguage = 'es' | 'en' | 'eu';
export type TelemetryOs = 'android' | 'windows' | 'macos' | 'linux' | 'ios' | 'chromeos' | 'other';
export type TelemetryBrowser =
  'webview' | 'chrome' | 'firefox' | 'safari' | 'edge' | 'samsung' | 'other';

export interface TelemetryDevice {
  os: TelemetryOs;
  osVersion: string;
  model: string;
  browser: TelemetryBrowser;
  browserVersion: string;
}

export interface TelemetryProfile {
  tracks: number;
  playlists: number;
  /** 1-3 without repeats; the current home first. */
  homes: TelemetryHome[];
  language: TelemetryLanguage;
  groups: number;
  device: TelemetryDevice;
  /** Only after accepting the updated policy. */
  setup?: TelemetrySetup;
}

export interface TelemetryHabits {
  /** 'YYYY-MM' (local month, like MonthStats.month). */
  month: string;
  /** 24 integers: listening minutes by local start hour (0 = 00:00). */
  hours: number[];
  /** 7 integers: minutes by local day, 0 = Monday. */
  weekdays: number[];
  sessions: number;
  sessionMinutes: number;
  longestSessionMinutes: number;
  /** Minutes of plays that started offline. */
  offlineMinutes: number;
  /** Uses in the month. */
  features: Partial<Record<TelemetryFeature, number>>;
}

export interface TelemetryErrorDetail {
  area: TelemetryErrorKind;
  cause: TelemetryErrorCause;
  count: number;
}

export interface TelemetryExtra {
  profile: TelemetryProfile;
  /** 0-2 months, without repeats. */
  habits: TelemetryHabits[];
  /** Since the last report; 0-10 entries, without repeated area+cause. */
  errors: TelemetryErrorDetail[];
  /** Only after accepting the updated policy. */
  detail?: TelemetryDetail;
}

const LIMIT = TELEMETRY_EXTRA_LIMITS;
const MAX_HABIT_MONTHS = 2;
const AREAS: readonly string[] = ['play', 'download', 'save'];
const HOMES: readonly string[] = ['device', 'drive', 'cloudflare'];
const LANGUAGES: readonly string[] = ['es', 'en', 'eu'];
const OSES: readonly string[] = [
  'android',
  'windows',
  'macos',
  'linux',
  'ios',
  'chromeos',
  'other',
];
const BROWSERS: readonly string[] = [
  'webview',
  'chrome',
  'firefox',
  'safari',
  'edge',
  'samsung',
  'other',
];
const OS_VERSION_RE = /^\d{1,3}(\.\d{1,3}){0,2}$/;
const MODEL_RE = new RegExp(`^[A-Za-z0-9 ._()+-]{1,${LIMIT.textMax}}$`);
const BROWSER_VERSION_RE = /^\d{1,4}$/;

function isRecord(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw);
}

function int(raw: unknown, max: number): number | null {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return null;
  return raw >= 0 && raw <= max ? raw : null;
}

function minuteSeries(raw: unknown, length: number): number[] | null {
  if (!Array.isArray(raw) || raw.length !== length) return null;
  // Array.from turns holes into undefined, so sparse arrays are rejected too.
  const values = Array.from(raw, (value: unknown) => int(value, LIMIT.maxMonthMinutes));
  return values.every((value): value is number => value !== null) ? values : null;
}

function text(raw: unknown, pattern: RegExp): string | null {
  if (typeof raw !== 'string') return null;
  return pattern.test(raw) ? raw : '';
}

function orOther<T extends string>(raw: unknown, known: readonly string[]): T | null {
  if (typeof raw !== 'string') return null;
  return (known.includes(raw) ? raw : 'other') as T;
}

function sanitizeDevice(raw: unknown): TelemetryDevice | null {
  if (!isRecord(raw)) return null;
  const os = orOther<TelemetryOs>(raw.os, OSES);
  const browser = orOther<TelemetryBrowser>(raw.browser, BROWSERS);
  const osVersion = text(raw.osVersion, OS_VERSION_RE);
  const model = text(raw.model, MODEL_RE);
  const browserVersion = text(raw.browserVersion, BROWSER_VERSION_RE);
  if (os === null || browser === null) return null;
  if (osVersion === null || model === null || browserVersion === null) return null;
  return { os, osVersion, model, browser, browserVersion };
}

function sanitizeHomes(raw: unknown): TelemetryHome[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > HOMES.length) return null;
  if (new Set(raw).size !== raw.length) return null;
  if (!raw.every((home): home is TelemetryHome => HOMES.includes(home as string))) return null;
  return [...raw];
}

function sanitizeProfile(raw: unknown): TelemetryProfile | null {
  if (!isRecord(raw)) return null;
  const tracks = int(raw.tracks, LIMIT.maxTracks);
  const playlists = int(raw.playlists, LIMIT.maxPlaylists);
  const groups = int(raw.groups, LIMIT.maxGroups);
  const homes = sanitizeHomes(raw.homes);
  const device = sanitizeDevice(raw.device);
  const { language } = raw;
  if (tracks === null || playlists === null || groups === null || !homes || !device) return null;
  if (typeof language !== 'string' || !LANGUAGES.includes(language)) return null;
  const profile = {
    tracks,
    playlists,
    homes,
    language: language as TelemetryLanguage,
    groups,
    device,
  };
  // A bad set-up or detail must not cost the rest.
  const setup = sanitizeTelemetrySetup(raw.setup);
  return setup ? { ...profile, setup } : profile;
}

function sanitizeFeatures(raw: unknown): TelemetryHabits['features'] | null {
  if (!isRecord(raw)) return null;
  const out: TelemetryHabits['features'] = {};
  for (const feature of TELEMETRY_FEATURES) {
    if (!Object.hasOwn(raw, feature)) continue;
    const uses = int(raw[feature], LIMIT.maxCount);
    if (uses === null) return null;
    out[feature] = uses;
  }
  return out;
}

function sanitizeHabitMonth(raw: unknown, now: number): TelemetryHabits | null {
  if (!isRecord(raw)) return null;
  const { month } = raw;
  if (typeof month !== 'string' || !isAcceptableMonth(month, now)) return null;
  const hours = minuteSeries(raw.hours, 24);
  const weekdays = minuteSeries(raw.weekdays, 7);
  const sessions = int(raw.sessions, LIMIT.maxCount);
  const sessionMinutes = int(raw.sessionMinutes, LIMIT.maxMonthMinutes);
  const longestSessionMinutes = int(raw.longestSessionMinutes, LIMIT.maxMonthMinutes);
  const offlineMinutes = int(raw.offlineMinutes, LIMIT.maxMonthMinutes);
  const features = sanitizeFeatures(raw.features);
  if (!hours || !weekdays || !features || sessions === null) return null;
  if (sessionMinutes === null || longestSessionMinutes === null || offlineMinutes === null)
    return null;
  return {
    month,
    hours,
    weekdays,
    sessions,
    sessionMinutes,
    longestSessionMinutes,
    offlineMinutes,
    features,
  };
}

function sanitizeHabits(raw: unknown, now: number): TelemetryHabits[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_HABIT_MONTHS) return null;
  const out: TelemetryHabits[] = [];
  for (const item of raw) {
    const habits = sanitizeHabitMonth(item, now);
    if (!habits || out.some((kept) => kept.month === habits.month)) return null;
    out.push(habits);
  }
  return out;
}

function sanitizeDetail(raw: unknown): TelemetryErrorDetail | null {
  if (!isRecord(raw)) return null;
  const { area } = raw;
  if (typeof area !== 'string' || !AREAS.includes(area)) return null;
  const cause = orOther<TelemetryErrorCause>(raw.cause, TELEMETRY_ERROR_CAUSES);
  const count = int(raw.count, LIMIT.maxCount);
  if (cause === null || count === null) return null;
  return { area: area as TelemetryErrorKind, cause, count };
}

function sanitizeDetails(raw: unknown): TelemetryErrorDetail[] | null {
  if (!Array.isArray(raw) || raw.length > LIMIT.maxErrorDetails) return null;
  const sent = new Set<string>();
  // Several unknown causes from a newer app collapse into 'other': those are added up,
  // while a pair that was already repeated as sent is rejected.
  const merged = new Map<string, TelemetryErrorDetail>();
  for (const item of raw) {
    const detail = sanitizeDetail(item);
    if (!detail) return null;
    const sentKey = JSON.stringify([detail.area, (item as Record<string, unknown>).cause]);
    if (sent.has(sentKey)) return null;
    sent.add(sentKey);
    const key = `${detail.area}:${detail.cause}`;
    const count = Math.min(LIMIT.maxCount, detail.count + (merged.get(key)?.count ?? 0));
    merged.set(key, { ...detail, count });
  }
  return [...merged.values()];
}

/** null if the structure or the ranges are unacceptable. Unknown enums: a feature is dropped,
 *  cause and os/browser become 'other'; texts that fail their pattern become ''. */
export function sanitizeTelemetryExtra(raw: unknown, now: number): TelemetryExtra | null {
  if (!isRecord(raw)) return null;
  const profile = sanitizeProfile(raw.profile);
  const habits = sanitizeHabits(raw.habits, now);
  const errors = sanitizeDetails(raw.errors);
  if (!profile || !habits || !errors) return null;
  const detail = sanitizeTelemetryDetail(raw.detail, now);
  return { profile, habits, errors, ...(detail && { detail }) };
}
