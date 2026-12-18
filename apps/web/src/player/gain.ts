import { audio } from './runtime';

const DEFAULT_RAMP_MS = 1500;
const RAMP_STEP_MS = 50;

let user = 1;
let norm = 1;
let fade = 1;
let rampTimer: ReturnType<typeof setInterval> | null = null;

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** Pure: userVolume × normGain × fadeGain clamped to [0, 1]. */
export function effectiveVolume(userVol: number, normGain: number, fadeGain: number): number {
  return clamp01(userVol * normGain * fadeGain);
}

function apply(): void {
  audio.volume = effectiveVolume(user, norm, fade);
}

function stopRamp(): void {
  if (rampTimer !== null) clearInterval(rampTimer);
  rampTimer = null;
}

/** Single place that writes audio.volume. */
export function initVolume(userVolume: number): void {
  user = clamp01(userVolume);
  apply();
}

export function setUserVolume(volume: number): void {
  user = clamp01(volume);
  apply();
}

export function setNormGain(gain: number, rampMs: number = DEFAULT_RAMP_MS): void {
  stopRamp();
  const target = clamp01(gain);
  if (rampMs <= 0 || target === norm) {
    norm = target;
    apply();
    return;
  }
  const from = norm;
  const steps = Math.max(1, Math.round(rampMs / RAMP_STEP_MS));
  let step = 0;
  rampTimer = setInterval(() => {
    step++;
    norm = step >= steps ? target : from + ((target - from) * step) / steps;
    apply();
    if (step >= steps) stopRamp();
  }, RAMP_STEP_MS);
}

/** Used by the crossfade; applied immediately, no ramp. */
export function setFadeGain(gain: number): void {
  fade = clamp01(gain);
  apply();
}

export function currentNormGain(): number {
  return norm;
}

export function userVolume(): number {
  return user;
}
