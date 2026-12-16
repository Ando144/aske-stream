import { TELEMETRY_LIMITS, type TelemetryErrorKind } from '@aske/shared/telemetry';
import { loadValue, savePref } from '../lib/storage';
import { maySendTelemetry, useStats } from '../stores/stats';

type ErrorCounts = Partial<Record<TelemetryErrorKind, number>>;

const KEY = 'telemetry-errors';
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
export function countError(kind: TelemetryErrorKind): void {
  if (!maySendTelemetry(useStats.getState().consent)) return;
  restoreErrorCounts({ [kind]: 1 });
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
