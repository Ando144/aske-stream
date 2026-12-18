import {
  clampCrossfade,
  effectiveCrossfade,
  fadeIn,
  fadeOut,
  hasNextSong,
  shouldStartCrossfade,
} from '../audio/crossfade';
import { canUseNetwork } from '../stores/connectivity';
import { usePrefs } from '../stores/prefs';
import type { usePlayer } from '../stores/player';
import { currentNormGain, setFadeGain, userVolume } from './gain';
import { audio, rt } from './runtime';

export interface CrossfadeDeps {
  store: Pick<typeof usePlayer, 'getState'>;
  isPodcast: (id: string | null) => boolean;
  advance: (auto: boolean) => void;
}

const TICK_MS = 50;

interface ActiveFade {
  tail: HTMLAudioElement;
  owned: string | null;
  oldId: string | null;
  startedAt: number;
  durationMs: number;
  oldNorm: number;
  pauseSeq: number;
  loadSeq: number;
  timer: ReturnType<typeof setInterval>;
}

function startTail(): HTMLAudioElement {
  const tail = new Audio();
  tail.src = audio.currentSrc;
  tail.currentTime = audio.currentTime;
  tail.muted = audio.muted;
  tail.playbackRate = audio.playbackRate;
  tail.volume = userVolume() * currentNormGain();
  void tail.play().catch(() => undefined);
  return tail;
}

function stopFade(fade: ActiveFade): void {
  clearInterval(fade.timer);
  fade.tail.pause();
  fade.tail.removeAttribute('src');
  fade.tail.load();
  if (fade.owned) URL.revokeObjectURL(fade.owned);
  setFadeGain(1);
}

function tick(fade: ActiveFade, finish: () => void): void {
  const progress = (Date.now() - fade.startedAt) / fade.durationMs;
  const interrupted = rt.userPauseSeq !== fade.pauseSeq || rt.loadSeq !== fade.loadSeq;
  if (progress >= 1 || interrupted || fade.tail.ended || fade.tail.error) {
    finish();
    return;
  }
  fade.tail.muted = audio.muted;
  fade.tail.volume = Math.min(1, Math.max(0, userVolume() * fade.oldNorm * fadeOut(progress)));
  setFadeGain(fadeIn(progress));
}

let active: ActiveFade | null = null;

/** True while the old song is still the loaded one: its `ended` must not advance the queue. */
export function isCrossfadeHandoverPending(): boolean {
  return active !== null && rt.loadedId === active.oldId;
}

function attachStartWatcher(deps: CrossfadeDeps, begin: (seconds: number) => void): void {
  let startedFor: string | null = null;
  audio.addEventListener('timeupdate', () => {
    if (rt.loadedId !== startedFor) startedFor = null;
    if (active || rt.hls) return;
    const state = deps.store.getState();
    if (state.mode !== 'track' || !rt.loadedId) return;
    const seconds = clampCrossfade(usePrefs.getState().crossfadeSeconds);
    const check = {
      seconds,
      currentTime: audio.currentTime,
      duration: audio.duration,
      isPodcast: deps.isPodcast(state.currentId),
      repeat: state.repeat,
      hasNext: hasNextSong(state),
      offline: !canUseNetwork(),
      streamed: !audio.currentSrc.startsWith('blob:'),
      alreadyStarted: startedFor === rt.loadedId,
    };
    if (!shouldStartCrossfade(check)) return;
    startedFor = rt.loadedId;
    begin(effectiveCrossfade(seconds, audio.duration));
  });
}

/** Crossfade: the old song keeps playing in a second element while the main one moves on. */
export function attachCrossfade(deps: CrossfadeDeps): void {
  const finish = () => {
    if (!active) return;
    const fade = active;
    active = null;
    stopFade(fade);
  };

  const begin = (seconds: number) => {
    const owned = rt.objectUrl;
    const tail = startTail();
    rt.objectUrl = null;
    const oldNorm = currentNormGain();
    const oldId = rt.loadedId;
    setFadeGain(0);
    const pauseSeq = rt.userPauseSeq;
    const fade: ActiveFade = {
      tail,
      owned,
      oldId,
      startedAt: Date.now(),
      durationMs: seconds * 1000,
      oldNorm,
      pauseSeq,
      loadSeq: rt.loadSeq,
      timer: setInterval(() => tick(fade, finish), TICK_MS),
    };
    active = fade;
    deps.advance(true);
    fade.loadSeq = rt.loadSeq;
  };

  attachStartWatcher(deps, begin);
}
