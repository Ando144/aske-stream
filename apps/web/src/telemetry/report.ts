import type { MonthStats } from '@aske/shared/groups';
import type { TelemetryExtra, TelemetryHabits } from '@aske/shared/telemetryExtra';
import { TELEMETRY_LIMITS, type TelemetryReport } from '@aske/shared/telemetry';
import { buildMonthStats, monthKeyOfPeriod, uploadRange } from '../groups/snapshot';
import { hubAvailable, hubFetch } from '../hub/client';
import { loadValue, savePref } from '../lib/storage';
import { isNative } from '../native/platform';
import { currentPeriod, shiftPeriod, type PlayRecord, type RecapPeriod } from '../stats/recap';
import {
  detailAllowed,
  getStatsRepo,
  maySendExtra,
  maySendTelemetry,
  useStats,
} from '../stores/stats';
import { buildDays, detailFrom, restoreSuccesses, takeSuccesses } from './detail';
import {
  clearErrorDetails,
  restoreErrorCounts,
  restoreErrorDetails,
  takeErrorCounts,
  takeErrorDetails,
} from './errors';
import { buildHabits } from './habits';
import { forgetInstallKey, getOrCreateInstallKey, readInstallKey } from './installKey';
import { buildProfile } from './profile';
import { clearFeatureCounts, featureCountsFor, startUsageWatch } from './usage';

const LAST_KEY = 'telemetry-last';
const PENDING_KEY = 'telemetry-erase-pending';
const SINCE_KEY = 'telemetry-since';
const EXTRA_SINCE_KEY = 'telemetry-extra-since';
const DETAIL_SINCE_KEY = 'telemetry-detail-since';
const SENT_LISTENS_KEY = 'telemetry-sent-listens';
const CHECK_EVERY_MS = 5 * 60 * 1000;

/** When the current 'on' was given. If unknown it starts now, so no older listen can leak. */
function consentedSince(key: string): number {
  const saved = loadValue<number | null>(key, null);
  if (saved !== null) return saved;
  const now = Date.now();
  savePref(key, now);
  return now;
}

/** Reports and erases run one at a time, so a DELETE can never be overtaken by a POST. */
let queue: Promise<void> = Promise.resolve();

function enqueue(task: () => Promise<void>): Promise<void> {
  queue = queue.then(task).catch((err: unknown) => {
    console.warn('Telemetry task failed', err);
  });
  return queue;
}

/** Resolves once every queued report or erase has finished. */
export async function waitForTelemetry(): Promise<void> {
  let seen: Promise<void>;
  do {
    seen = queue;
    await seen;
  } while (seen !== queue);
}

const isErasePending = () => loadValue<boolean>(PENDING_KEY, false);
const maySendNow = () => maySendTelemetry(useStats.getState().consent) && !isErasePending();
const maySendExtraNow = () => {
  const { consent, extra } = useStats.getState();
  return maySendExtra(consent, extra) && !isErasePending();
};

function duePeriods(now: number): RecapPeriod[] | null {
  const last = loadValue<number | null>(LAST_KEY, null);
  const current = currentPeriod('month', now);
  if (last === null) return [current];
  const before = currentPeriod('month', last);
  const changed = uploadRange([before]).from !== uploadRange([current]).from;
  if (changed) return [current, shiftPeriod(current, -1)];
  const elapsed = now - last;
  return elapsed < 0 || elapsed >= TELEMETRY_LIMITS.reportEveryMs ? [current] : null;
}

async function recordsFor(periods: RecapPeriod[]): Promise<PlayRecord[]> {
  const { from, to } = uploadRange(periods);
  const stored = await getStatsRepo().listBetween(from, to);
  // Read after the await: a new "yes" may have been given while the history was loading.
  const since = consentedSince(SINCE_KEY);
  return stored.filter((r) => r.startedAt >= since);
}

/** Changes when a listen is added and also when an ongoing one gets longer. */
function fingerprintOf(records: PlayRecord[], period: RecapPeriod): string {
  const { from, to } = uploadRange([period]);
  const inPeriod = records.filter((r) => r.startedAt >= from && r.startedAt < to);
  const seconds = inPeriod.reduce((total, r) => total + r.listenedSec, 0);
  return `${inPeriod.length}:${Math.round(seconds)}`;
}

async function periodsToSend(now: number): Promise<RecapPeriod[] | null> {
  const due = duePeriods(now);
  if (due) return due;
  const last = loadValue<number | null>(LAST_KEY, null) ?? now;
  if (now - last < TELEMETRY_LIMITS.reportNewListensEveryMs) return null;
  const current = currentPeriod('month', now);
  const fingerprint = fingerprintOf(await recordsFor([current]), current);
  const sent = loadValue<string>(SENT_LISTENS_KEY, '0:0');
  return fingerprint === '0:0' || fingerprint === sent ? null : [current];
}

function monthsFor(records: PlayRecord[], periods: RecapPeriod[]): MonthStats[] {
  return periods.map((p) => buildMonthStats(records, p)).filter((s) => s.plays > 0);
}

function hasActivity(habits: TelemetryHabits): boolean {
  const uses = Object.values(habits.features).some((n) => n > 0);
  return uses || habits.hours.some((minutes) => minutes > 0);
}

/** `records` are already cut at the basic yes; the extended one may be later. */
function habitsFor(records: PlayRecord[], periods: RecapPeriod[]): TelemetryHabits[] {
  const since = consentedSince(EXTRA_SINCE_KEY);
  const allowed = records.filter((r) => r.startedAt >= since);
  return periods
    .map((p) => buildHabits(allowed, p, featureCountsFor(monthKeyOfPeriod(p))))
    .filter(hasActivity);
}

/** The extended part is optional: failing to read it must not hold back the basic report. */
async function profileIfAllowed() {
  if (!maySendExtraNow()) return null;
  try {
    return await buildProfile();
  } catch (err) {
    console.warn('Telemetry profile failed', err);
    return null;
  }
}

/** Never from before any of the three yeses. */
async function daysToSend(now: number) {
  const from = detailFrom(loadValue<number | null>(LAST_KEY, null), now);
  const stored = await getStatsRepo().listBetween(from, now + 1);
  const since = Math.max(
    ...[SINCE_KEY, EXTRA_SINCE_KEY, DETAIL_SINCE_KEY].map((key) => consentedSince(key)),
  );
  return buildDays(stored.filter((r) => r.startedAt >= since));
}

async function collect(periods: RecapPeriod[], now: number) {
  const records = await recordsFor(periods);
  const days = detailAllowed() ? await daysToSend(now) : [];
  const profile = await profileIfAllowed();
  // Built after the last await, so it reflects the permission as it is now.
  const extra: TelemetryExtra | null =
    profile && maySendExtraNow()
      ? {
          profile,
          habits: habitsFor(records, periods),
          errors: [],
          ...(detailAllowed() && { detail: { days, successes: {} } }),
        }
      : null;
  const listens = fingerprintOf(records, periods[0]!);
  return { months: monthsFor(records, periods), extra, listens };
}

function restoreAfterFailure(sent: TelemetryReport, extraSince: number | null): void {
  if (!maySendNow()) return;
  restoreErrorCounts(sent.errors);
  if (!sent.extra || !maySendExtraNow()) return;
  // A different date means it was switched off and on again: those details were withdrawn.
  if (loadValue<number | null>(EXTRA_SINCE_KEY, null) !== extraSince) return;
  restoreErrorDetails(sent.extra.errors);
  if (sent.extra.detail) restoreSuccesses(sent.extra.detail.successes);
}

/** Takes what is counted since the last report, so that it is not sent twice. */
function withCounts(extra: TelemetryExtra): TelemetryExtra {
  const { detail } = extra;
  return {
    ...extra,
    errors: takeErrorDetails(),
    ...(detail && { detail: { ...detail, successes: takeSuccesses() } }),
  };
}

async function post(months: MonthStats[], extra: TelemetryExtra | null): Promise<void> {
  const key = getOrCreateInstallKey();
  const extraSince = loadValue<number | null>(EXTRA_SINCE_KEY, null);
  const report: TelemetryReport = {
    appVersion: __APP_VERSION__,
    platform: isNative ? 'android' : 'web',
    months,
    errors: takeErrorCounts(),
    ...(extra && { extra: withCounts(extra) }),
  };
  try {
    await hubFetch('/telemetry', {
      method: 'POST',
      headers: { 'X-Device-Key': key },
      json: report,
    });
  } catch (err) {
    restoreAfterFailure(report, extraSince);
    throw err;
  }
}

async function erase(): Promise<void> {
  const key = readInstallKey();
  if (key) {
    if (!hubAvailable()) return;
    await hubFetch('/telemetry', { method: 'DELETE', headers: { 'X-Device-Key': key } });
  }
  forgetInstallKey();
  takeErrorCounts();
  savePref(LAST_KEY, null);
  savePref(SENT_LISTENS_KEY, null);
  savePref(PENDING_KEY, false);
}

async function report(): Promise<void> {
  if (isErasePending()) await erase();
  if (!maySendNow() || !hubAvailable()) return;
  const now = Date.now();
  const periods = await periodsToSend(now);
  if (!periods) return;
  const { months, extra, listens } = await collect(periods, now);
  // The permission may have been withdrawn while the history or the profile was being read.
  if (!maySendNow()) return;
  await post(months, extra);
  if (!maySendNow()) return;
  savePref(LAST_KEY, now);
  savePref(SENT_LISTENS_KEY, listens);
}

/** Sends the anonymous report if it is allowed and due. */
export function maybeReport(): Promise<void> {
  return enqueue(report);
}

function forgetExtra(): void {
  clearFeatureCounts();
  clearErrorDetails();
  savePref(EXTRA_SINCE_KEY, null);
  takeSuccesses();
  savePref(DETAIL_SINCE_KEY, null);
}

function withdraw(): void {
  takeErrorCounts();
  if (!readInstallKey()) return;
  // Saved before any await: if the app closes now, the next start finishes the job.
  savePref(PENDING_KEY, true);
  void enqueue(erase);
}

type Permissions = Pick<ReturnType<typeof useStats.getState>, 'consent' | 'extra' | 'detail'>;

function onPermissionChange(now: Permissions, before: Permissions): void {
  const consentGiven = now.consent === 'on' && before.consent !== 'on';
  const consentLost = now.consent !== 'on' && before.consent === 'on';
  const extraGiven =
    maySendExtra(now.consent, now.extra) && !maySendExtra(before.consent, before.extra);
  const extraLost = consentLost || (now.extra === 'off' && before.extra !== 'off');
  const detailGiven = now.detail === 'on' && before.detail !== 'on';
  if (extraLost) forgetExtra();
  if (consentLost) withdraw();
  if (consentGiven) savePref(SINCE_KEY, Date.now());
  if (extraGiven) savePref(EXTRA_SINCE_KEY, Date.now());
  if (detailGiven) savePref(DETAIL_SINCE_KEY, Date.now());
  if (consentGiven || extraGiven || detailGiven) void maybeReport();
}

function eraseLeftovers(): void {
  const allowed = maySendTelemetry(useStats.getState().consent);
  if (!isErasePending() && (allowed || !readInstallKey())) return;
  savePref(PENDING_KEY, true);
  void enqueue(erase);
}

let stop: (() => void) | null = null;

/** Wires the anonymous report to app start, foreground, connectivity, a timer and the permission. */
export function startTelemetry(): void {
  stop?.();
  const onVisible = () => {
    if (document.visibilityState === 'visible') void maybeReport();
  };
  const onOnline = () => {
    if (isErasePending()) void maybeReport();
  };
  const unsubscribe = useStats.subscribe(onPermissionChange);
  const stopUsageWatch = startUsageWatch();
  // Someone can listen for hours without leaving the app, so no other event would fire.
  const timer = setInterval(() => void maybeReport(), CHECK_EVERY_MS);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onOnline);
  stop = () => {
    unsubscribe();
    clearInterval(timer);
    stopUsageWatch();
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', onOnline);
  };
  eraseLeftovers();
  void maybeReport();
}
