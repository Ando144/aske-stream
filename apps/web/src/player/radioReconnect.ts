/** When to try a live station again after it stops sounding, and when to give up. Pure. */

export interface Outage {
  /** It has sounded at least once since it was put on. */
  heard: boolean;
  attempts: number;
  /** First failure of the current run of failures. */
  startedAt: number | null;
  /** Sounding without a failure since then. */
  soundingSince: number | null;
}

export type ReconnectStep = { retryInMs: number } | { fault: 'interrupted' | 'unreachable' };

const HEARD_DELAYS_MS = [1000, 2000, 5000, 10_000, 20_000, 30_000];
const NEW_DELAYS_MS = [2000, 5000];
const GIVE_UP_AFTER_MS = 5 * 60_000;
const SETTLED_AFTER_MS = 30_000;

export const freshOutage: Outage = {
  heard: false,
  attempts: 0,
  startedAt: null,
  soundingSince: null,
};

/** It is sounding at `now`; long enough, and the count starts again. */
export function progressed(outage: Outage, now: number): Outage {
  const soundingSince = outage.soundingSince ?? now;
  const settled = now - soundingSince >= SETTLED_AFTER_MS;
  return {
    heard: true,
    soundingSince,
    attempts: settled ? 0 : outage.attempts,
    startedAt: settled ? null : outage.startedAt,
  };
}

export function failed(outage: Outage, now: number): { outage: Outage; step: ReconnectStep } {
  const startedAt = outage.startedAt ?? now;
  const next = { ...outage, startedAt, soundingSince: null, attempts: outage.attempts + 1 };
  const give = (fault: 'interrupted' | 'unreachable') => ({ outage: next, step: { fault } });
  if (!outage.heard) {
    const delay = NEW_DELAYS_MS[outage.attempts];
    return delay === undefined ? give('unreachable') : { outage: next, step: { retryInMs: delay } };
  }
  if (now - startedAt >= GIVE_UP_AFTER_MS) return give('interrupted');
  const retryInMs = HEARD_DELAYS_MS[Math.min(outage.attempts, HEARD_DELAYS_MS.length - 1)]!;
  return { outage: next, step: { retryInMs } };
}

/** `ms` spent without network do not count towards giving up. */
export function waited(outage: Outage, ms: number): Outage {
  return outage.startedAt === null ? outage : { ...outage, startedAt: outage.startedAt + ms };
}
