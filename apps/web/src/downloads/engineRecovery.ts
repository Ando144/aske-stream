export type EngineChannel = 'stable' | 'nightly';
export const RECOVERY_KEY = 'downloader-recovery';
export const FRESH_ENGINE_MS = 6 * 3600 * 1000;
export const PARK_MS = 12 * 3600 * 1000;
const MAX_VIDEO_RETRIES = 2;

export interface RecoveryState {
  channel: EngineChannel;
  level: 'none' | 'updated_stable' | 'updated_nightly' | 'parked';
  parkedUntil: number | null;
}
export const INITIAL_RECOVERY: RecoveryState = {
  channel: 'stable',
  level: 'none',
  parkedUntil: null,
};

export type FailureDecision =
  | { kind: 'wait-update' }
  | { kind: 'update'; channel: EngineChannel }
  | { kind: 'hold'; until: number }
  | { kind: 'give-up' };

interface FailureContext {
  now: number;
  engineUpdatedAt: number;
  updating: boolean;
}

export function isParked(s: RecoveryState, now: number): boolean {
  return s.level === 'parked' && s.parkedUntil !== null && s.parkedUntil > now;
}

function decideFromStart(s: RecoveryState, ctx: FailureContext): FailureDecision {
  const fresh = ctx.now - ctx.engineUpdatedAt < FRESH_ENGINE_MS;
  if (s.channel === 'stable') {
    return { kind: 'update', channel: fresh ? 'nightly' : 'stable' };
  }
  return fresh
    ? { kind: 'hold', until: ctx.now + PARK_MS }
    : { kind: 'update', channel: 'nightly' };
}

export function decideFailure(
  s: RecoveryState,
  job: { engineRetries?: number },
  ctx: FailureContext,
): FailureDecision {
  if (ctx.updating) return { kind: 'wait-update' };
  if (isParked(s, ctx.now)) return { kind: 'hold', until: s.parkedUntil! };
  if (s.level === 'none') {
    if ((job.engineRetries ?? 0) >= MAX_VIDEO_RETRIES) return { kind: 'give-up' };
    return decideFromStart(s, ctx);
  }
  if (s.level === 'updated_nightly') return { kind: 'hold', until: ctx.now + PARK_MS };
  return { kind: 'update', channel: 'nightly' };
}

export function afterUpdate(_s: RecoveryState, channel: EngineChannel): RecoveryState {
  return {
    channel,
    level: channel === 'stable' ? 'updated_stable' : 'updated_nightly',
    parkedUntil: null,
  };
}

export function afterPark(s: RecoveryState, until: number): RecoveryState {
  return { ...s, level: 'parked', parkedUntil: until };
}

export function afterSuccess(s: RecoveryState): RecoveryState {
  return { channel: s.channel, level: 'none', parkedUntil: null };
}

function datePart(tag: string): number[] | null {
  const m = /^(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec(tag.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** True when the newest stable yt-dlp release is newer (by date) than the installed one. */
export function isStableNewer(stableTag: string, installed: string): boolean {
  const a = datePart(stableTag);
  const b = datePart(installed);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! > b[i]!;
  return false;
}
