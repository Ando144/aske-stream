/** The second <audio> element of a crossfade: it copies the song that is about to end. */
import { correctionFor, isAligned } from '../audio/handover';
import { audio } from './runtime';

/** Enough data to play on from the current position. */
const HAVE_FUTURE_DATA = 3;
/**
 * Too quiet to hear, but not 0: Chromium plays a volume of 0 without the real audio output, and
 * moving to it once the volume goes up shifts the song about 80 ms, which sounds like an echo.
 */
const INAUDIBLE = 0.001;

export interface Tail {
  el: HTMLAudioElement;
  src: string;
  /** Position seen in the previous step, to know whether it is really moving. */
  lastTime: number;
  jumped: boolean;
  warned: boolean;
}

/** Silent copy of the main source, placed at `startAt()` as soon as its length is known. */
export function createTail(startAt: () => number): Tail {
  const el = new Audio();
  const src = audio.currentSrc;
  el.preload = 'auto';
  el.volume = INAUDIBLE;
  el.muted = audio.muted;
  el.addEventListener('loadedmetadata', () => void (el.currentTime = startAt()), { once: true });
  el.src = src;
  return { el, src, lastTime: 0, jumped: false, warned: false };
}

export function releaseTail({ el }: Tail): void {
  el.pause();
  el.removeAttribute('src');
  el.load();
}

function start(tail: Tail): void {
  tail.el.playbackRate = audio.playbackRate;
  tail.lastTime = tail.el.currentTime;
  tail.el.play().catch((error: unknown) => {
    // Tried again on the next step; if it never plays, the song just ends without a fade.
    if (!tail.warned) console.warn('[aske-crossfade]', error);
    tail.warned = true;
  });
}

/** Brings the moving tail closer to the main player. True when both are in step. */
function align(tail: Tail): boolean {
  const { el } = tail;
  const moving = el.currentTime > tail.lastTime;
  tail.lastTime = el.currentTime;
  if (!moving) return false;
  const diff = el.currentTime - audio.currentTime;
  const fix = correctionFor(diff, audio.playbackRate, !tail.jumped);
  if (fix.jump) {
    tail.jumped = true;
    el.currentTime = tail.lastTime = audio.currentTime;
    return false;
  }
  if (el.playbackRate !== fix.rate) el.playbackRate = fix.rate;
  return isAligned(diff);
}

/**
 * One step of the preparation: starts the tail in silence once the main player reaches `leadIn`
 * and then keeps it in step. True when it can take over.
 */
export function steerTail(tail: Tail, leadIn: number): boolean {
  const { el } = tail;
  el.muted = audio.muted;
  if (el.seeking || el.readyState < HAVE_FUTURE_DATA) return false;
  // The main player has gone back: wait for it to reach the starting point again.
  if (audio.currentTime < leadIn) {
    if (!el.paused) {
      el.pause();
      el.currentTime = leadIn;
      tail.jumped = false;
    }
    return false;
  }
  if (!el.paused) return align(tail);
  start(tail);
  return false;
}
