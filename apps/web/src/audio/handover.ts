/** Pure rules to bring a second player in step with the main one and swap them (unit-tested). */
import { MIN_CROSSFADE_S } from './crossfade';

/** How long before the fade the second player is created. */
const PREPARE_AHEAD_S = 6;
/** How long it plays in silence before the fade, to get in step. */
const LEAD_IN_S = 1.5;
export const HANDOVER_MS = 120;
const ALIGNED_S = 0.03;
/** Differences above this are fixed with a jump instead of the playback rate. */
const JUMP_S = 0.5;
const MAX_RATE_SHIFT = 0.25;
const RATE_GAIN = 2;

/** `diff` is second player − main one, in seconds. */
export const isAligned = (diff: number): boolean => Math.abs(diff) <= ALIGNED_S;

export type Correction = { jump: true } | { jump: false; rate: number };

export function correctionFor(diff: number, mainRate: number, canJump: boolean): Correction {
  if (isAligned(diff)) return { jump: false, rate: mainRate };
  if (canJump && Math.abs(diff) > JUMP_S) return { jump: true };
  const shift = Math.min(MAX_RATE_SHIFT, Math.max(-MAX_RATE_SHIFT, -diff * RATE_GAIN));
  return { jump: false, rate: mainRate * (1 + shift) };
}

/** Both play the same signal: straight lines, so that their sum stays constant. */
export function handoverGains(progress: number): { main: number; tail: number } {
  const tail = Math.min(1, Math.max(0, progress));
  return { main: 1 - tail, tail };
}

/** Position of the main player where the handover starts, followed by `fade` seconds. */
export function fadeStartAt(duration: number, fade: number): number {
  return duration - fade - HANDOVER_MS / 1000;
}

/** Position of the main player where the second one starts in silence. */
export function leadInAt(duration: number, fade: number): number {
  return Math.max(0, fadeStartAt(duration, fade) - LEAD_IN_S);
}

export function inPrepareZone(currentTime: number, duration: number, fade: number): boolean {
  const remaining = duration - currentTime;
  return remaining <= fade + PREPARE_AHEAD_S && remaining >= MIN_CROSSFADE_S;
}
