import { TELEMETRY_LIMITS, type TelemetryErrorKind } from '@aske/shared/telemetry';
import {
  TELEMETRY_ERROR_CAUSES,
  TELEMETRY_EXTRA_LIMITS,
  type TelemetryErrorDetail,
} from '@aske/shared/telemetryExtra';
import { loadValue, savePref } from '../lib/storage';
import { maySendExtra, maySendTelemetry, useStats } from '../stores/stats';
import { classifyError } from './errorCause';

type ErrorCounts = Partial<Record<TelemetryErrorKind, number>>;

const KEY = 'telemetry-errors';
const DETAILS_KEY = 'telemetry-error-details';
const KINDS: readonly TelemetryErrorKind[] = ['play', 'download', 'save'];

function readCounts(): ErrorCounts {
  const saved = loadValue<Record<string, unknown> | null>(KEY, null);
  const out: ErrorCounts = {};
  for (const kind of KINDS) {
    const count = saved?.[kind];
    if (typeof count !== 'number' || !Number.isInteger(count) || count <= 0) continue;
    out[kind] = Math.min(count, TELEMETRY_LIMITS.maxErrorCount);
  }
  return out;
}

/** Counts one failure for the next anonymous report; nothing without permission. */
export function countError(kind: TelemetryErrorKind, err?: unknown): void {
  const { consent, extra } = useStats.getState();
  if (!maySendTelemetry(consent)) return;
  restoreErrorCounts({ [kind]: 1 });
  if (!maySendExtra(consent, extra)) return;
  const cause = classifyError(err, navigator.onLine);
  restoreErrorDetails([{ area: kind, cause, count: 1 }]);
}

function isDetail(raw: unknown): raw is TelemetryErrorDetail {
  if (typeof raw !== 'object' || raw === null) return false;
  const { area, cause, count } = raw as Record<string, unknown>;
  if (!KINDS.includes(area as TelemetryErrorKind)) return false;
  if (!(TELEMETRY_ERROR_CAUSES as readonly unknown[]).includes(cause)) return false;
  return typeof count === 'number' && Number.isInteger(count) && count > 0;
}

function readDetails(): TelemetryErrorDetail[] {
  const saved = loadValue<unknown>(DETAILS_KEY, null);
  return Array.isArray(saved) ? saved.filter(isDetail) : [];
}

/** Takes the pending details with the highest counts; the rest wait for the next report. */
export function takeErrorDetails(): TelemetryErrorDetail[] {
  const details = readDetails().sort((a, b) => b.count - a.count);
  savePref(DETAILS_KEY, details.slice(TELEMETRY_EXTRA_LIMITS.maxErrorDetails));
  return details.slice(0, TELEMETRY_EXTRA_LIMITS.maxErrorDetails);
}

/** Adds details back, on top of whatever failed meanwhile. */
export function restoreErrorDetails(details: TelemetryErrorDetail[]): void {
  const merged = new Map<string, TelemetryErrorDetail>();
  for (const detail of [...readDetails(), ...details]) {
    const key = `${detail.area}:${detail.cause}`;
    const count = (merged.get(key)?.count ?? 0) + detail.count;
    merged.set(key, { ...detail, count: Math.min(count, TELEMETRY_EXTRA_LIMITS.maxCount) });
  }
  savePref(DETAILS_KEY, [...merged.values()]);
}

export function clearErrorDetails(): void {
  savePref(DETAILS_KEY, []);
}

/** Returns the pending counts and sets them to zero. */
export function takeErrorCounts(): ErrorCounts {
  const counts = readCounts();
  savePref(KEY, {});
  return counts;
}

/** Adds counts back, on top of whatever failed meanwhile. */
export function restoreErrorCounts(counts: ErrorCounts): void {
  const merged = readCounts();
  for (const kind of KINDS) {
    const extra = counts[kind];
    if (!extra) continue;
    merged[kind] = Math.min((merged[kind] ?? 0) + extra, TELEMETRY_LIMITS.maxErrorCount);
  }
  savePref(KEY, merged);
}
