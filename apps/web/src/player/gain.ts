import { audio } from './runtime';

let user = 1;
let fade = 1;

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** Pure: userVolume × fadeGain clamped to [0, 1]. */
export function effectiveVolume(userVol: number, fadeGain: number): number {
  return clamp01(userVol * fadeGain);
}

function apply(): void {
  audio.volume = effectiveVolume(user, fade);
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

/** Used by the crossfade; applied immediately. */
export function setFadeGain(gain: number): void {
  fade = clamp01(gain);
  apply();
}

export function userVolume(): number {
  return user;
}
