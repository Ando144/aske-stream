import type { MonthStats } from '@aske/shared/groups';
import { TELEMETRY_LIMITS, type TelemetryReport } from '@aske/shared/telemetry';
import { buildMonthStats, uploadRange } from '../groups/snapshot';
import { hubAvailable, hubFetch } from '../hub/client';
import { loadValue, savePref } from '../lib/storage';
import { isNative } from '../native/platform';
import { currentPeriod, shiftPeriod, type RecapPeriod } from '../stats/recap';
import { getStatsRepo, maySendTelemetry, useStats } from '../stores/stats';
import { restoreErrorCounts, takeErrorCounts } from './errors';
import { forgetInstallKey, getOrCreateInstallKey, readInstallKey } from './installKey';

const LAST_KEY = 'telemetry-last';
const PENDING_KEY = 'telemetry-erase-pending';
const SINCE_KEY = 'telemetry-since';

/** When the current 'on' was given. If unknown it starts now, so no older listen can leak. */
function consentedSince(): number {
  const saved = loadValue<number | null>(SINCE_KEY, null);
  if (saved !== null) return saved;
  const now = Date.now();
  savePref(SINCE_KEY, now);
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

async function monthsFor(periods: RecapPeriod[]): Promise<MonthStats[]> {
  const { from, to } = uploadRange(periods);
  const stored = await getStatsRepo().listBetween(from, to);
  // Read after the await: a new "yes" may have been given while the history was loading.
  const since = consentedSince();
  const records = stored.filter((r) => r.startedAt >= since);
  return periods.map((p) => buildMonthStats(records, p)).filter((s) => s.plays > 0);
}

async function post(months: MonthStats[]): Promise<void> {
  const key = getOrCreateInstallKey();
  const errors = takeErrorCounts();
  const report: TelemetryReport = {
    appVersion: __APP_VERSION__,
    platform: isNative ? 'android' : 'web',
    months,
    errors,
  };
  try {
    await hubFetch('/telemetry', {
      method: 'POST',
      headers: { 'X-Device-Key': key },
      json: report,
    });
  } catch (err) {
    if (maySendNow()) restoreErrorCounts(errors);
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
  savePref(PENDING_KEY, false);
}

async function report(): Promise<void> {
  if (isErasePending()) await erase();
  if (!maySendNow() || !hubAvailable()) return;
  const now = Date.now();
  const periods = duePeriods(now);
  if (!periods) return;
  const months = await monthsFor(periods);
  // The permission may have been withdrawn while the history was being read.
  if (!maySendNow()) return;
  await post(months);
  if (maySendNow()) savePref(LAST_KEY, now);
}

/** Sends the anonymous report if it is allowed and due. */
export function maybeReport(): Promise<void> {
  return enqueue(report);
}

function onConsentChange(consent: string, previous: string): void {
  if (consent === previous) return;
  if (consent === 'on') {
    savePref(SINCE_KEY, Date.now());
    void maybeReport();
    return;
  }
  if (previous !== 'on') return;
  takeErrorCounts();
  if (!readInstallKey()) return;
  // Saved before any await: if the app closes now, the next start finishes the job.
  savePref(PENDING_KEY, true);
  void enqueue(erase);
}

function eraseLeftovers(): void {
  const allowed = maySendTelemetry(useStats.getState().consent);
  if (!isErasePending() && (allowed || !readInstallKey())) return;
  savePref(PENDING_KEY, true);
  void enqueue(erase);
}

let stop: (() => void) | null = null;

/** Wires the anonymous report to app start, foreground, connectivity and the permission. */
export function startTelemetry(): void {
  stop?.();
  const onVisible = () => {
    if (document.visibilityState === 'visible') void maybeReport();
  };
  const onOnline = () => {
    if (isErasePending()) void maybeReport();
  };
  const unsubscribe = useStats.subscribe((s, prev) => onConsentChange(s.consent, prev.consent));
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onOnline);
  stop = () => {
    unsubscribe();
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', onOnline);
  };
  eraseLeftovers();
  void maybeReport();
}
