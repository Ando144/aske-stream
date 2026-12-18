/** Pure rules and curves for the crossfade between songs (unit-tested). */
import { nextIndex, type RepeatMode } from '../player/queue';

export const MAX_CROSSFADE_S = 12;
export const MIN_CROSSFADE_S = 1;
const MIN_REMAINING_S = 0.25;

export function clampCrossfade(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  return Math.min(MAX_CROSSFADE_S, Math.max(0, Math.round(seconds)));
}

export function effectiveCrossfade(seconds: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  const value = Math.min(seconds, duration / 3);
  return value < MIN_CROSSFADE_S ? 0 : value;
}

export interface CrossfadeCheck {
  seconds: number;
  currentTime: number;
  duration: number;
  isPodcast: boolean;
  repeat: RepeatMode;
  hasNext: boolean;
  offline: boolean;
  streamed: boolean;
  alreadyStarted: boolean;
}

export function shouldStartCrossfade(c: CrossfadeCheck): boolean {
  if (c.seconds <= 0 || c.isPodcast || c.repeat === 'one' || !c.hasNext) return false;
  if (c.alreadyStarted || (c.offline && c.streamed)) return false;
  const fade = effectiveCrossfade(c.seconds, c.duration);
  if (fade <= 0) return false;
  const remaining = c.duration - c.currentTime;
  return remaining <= fade && remaining > MIN_REMAINING_S;
}

function clamp01(progress: number): number {
  return Math.min(1, Math.max(0, progress));
}

export function fadeIn(progress: number): number {
  return Math.sin((clamp01(progress) * Math.PI) / 2);
}

export function fadeOut(progress: number): number {
  return Math.cos((clamp01(progress) * Math.PI) / 2);
}

export function hasNextSong(s: {
  queue: string[];
  context: string[];
  index: number;
  repeat: RepeatMode;
}): boolean {
  return s.queue.length > 0 || nextIndex(s.context.length, s.index, s.repeat) !== null;
}
