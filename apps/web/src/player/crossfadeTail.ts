import {
  clampCrossfade,
  effectiveCrossfade,
  fadeIn,
  fadeOut,
  hasNextSong,
  shouldStartCrossfade,
} from '../audio/crossfade';
import {
  HANDOVER_MS,
  fadeStartAt,
  handoverGains,
  inPrepareZone,
  leadInAt,
} from '../audio/handover';
import { canUseNetwork } from '../stores/connectivity';
import { usePrefs } from '../stores/prefs';
import type { usePlayer } from '../stores/player';
import { createTail, releaseTail, steerTail, type Tail } from './fadeTail';
import { setFadeGain, userVolume } from './gain';
import { audio, rt } from './runtime';

export interface CrossfadeDeps {
  store: Pick<typeof usePlayer, 'getState'>;
  isPodcast: (id: string | null) => boolean;
  advance: (auto: boolean) => void;
}

const TICK_MS = 50;

/**
 * 'preparing': the second player gets in step in silence; 'handover': it takes over the old song;
 * 'fading': the main one has moved on and both songs cross.
 */
interface Job {
  phase: 'preparing' | 'handover' | 'fading';
  tail: Tail;
  oldId: string | null;
  pauseSeq: number;
  loadSeq: number;
  /** Start and length of the current phase (handover and fading). */
  startedAt: number;
  durationMs: number;
  /** Blob of the old song, ours to revoke once the main player lets go of it. */
  owned: string | null;
  timer?: ReturnType<typeof setInterval>;
}

interface Mixer {
  deps: CrossfadeDeps;
  job: Job | null;
  /** Song already mixed or given up on, until the position leaves the end of it. */
  doneFor: string | null;
}

/** Old song whose `ended` must not advance the queue: from the handover until another loads. */
let pendingId: string | null = null;

/** True while the old song is still the loaded one: its `ended` must not advance the queue. */
export function isCrossfadeHandoverPending(): boolean {
  if (pendingId !== null && rt.loadedId !== pendingId) pendingId = null;
  return pendingId !== null;
}

/** Seconds of crossfade for the loaded song, or 0 if it must not have one. */
function allowedFade({ deps }: Mixer): number {
  const state = deps.store.getState();
  // The cursor moves before the source does: no mixing while another song is loading.
  if (state.mode !== 'track' || rt.hls || !rt.loadedId || state.currentId !== rt.loadedId) return 0;
  const seconds = clampCrossfade(usePrefs.getState().crossfadeSeconds);
  const fade = effectiveCrossfade(seconds, audio.duration);
  const allowed = shouldStartCrossfade({
    seconds,
    // The rules as they will be during the fade; its exact start could be missed by rounding.
    currentTime: audio.duration - fade / 2,
    duration: audio.duration,
    isPodcast: deps.isPodcast(state.currentId),
    repeat: state.repeat,
    hasNext: hasNextSong(state),
    offline: !canUseNetwork(),
    streamed: !audio.currentSrc.startsWith('blob:'),
    alreadyStarted: false,
  });
  return allowed ? fade : 0;
}

function interrupted(job: Job): boolean {
  return rt.userPauseSeq !== job.pauseSeq || rt.loadSeq !== job.loadSeq || !!job.tail.el.error;
}

/** Something changed while the old song was still on the main player. */
function calledOff(job: Job): boolean {
  return (
    interrupted(job) ||
    rt.loadedId !== job.oldId ||
    audio.paused ||
    audio.currentSrc !== job.tail.src
  );
}

/** Drops the second player, leaving the volume and the blob as they should be without it. */
function finish(mixer: Mixer): void {
  const { job } = mixer;
  if (!job) return;
  mixer.job = null;
  clearInterval(job.timer);
  releaseTail(job.tail);
  if (job.owned) URL.revokeObjectURL(job.owned);
  if (job.phase === 'preparing') return;
  setFadeGain(1);
  if (job.phase === 'handover') pendingId = null;
}

function prepareStep(mixer: Mixer, job: Job): void {
  const fade = allowedFade(mixer);
  // Out of the zone also means less than a second left: too late to mix.
  if (!fade || calledOff(job) || !inPrepareZone(audio.currentTime, audio.duration, fade)) {
    if (job.tail.el.error) mixer.doneFor = job.oldId;
    finish(mixer);
    return;
  }
  if (audio.seeking) {
    job.tail.jumped = false;
    return;
  }
  const aligned = steerTail(job.tail, leadInAt(audio.duration, fade));
  if (!aligned || audio.currentTime < fadeStartAt(audio.duration, fade)) return;
  job.phase = 'handover';
  job.startedAt = Date.now();
  job.durationMs = fade * 1000;
  pendingId = job.oldId;
}

/** The second player is now the old song: the main one moves on to the next. */
function swap(mixer: Mixer, job: Job): void {
  const left = (audio.duration - audio.currentTime) * 1000;
  job.phase = 'fading';
  job.startedAt = Date.now();
  job.durationMs = Math.min(job.durationMs, left);
  job.owned = rt.objectUrl;
  rt.objectUrl = null;
  mixer.doneFor = job.oldId;
  mixer.deps.advance(true);
  job.loadSeq = rt.loadSeq;
}

function handoverStep(mixer: Mixer, job: Job): void {
  if (!allowedFade(mixer) || calledOff(job) || audio.seeking || job.tail.el.paused) {
    finish(mixer);
    return;
  }
  const progress = (Date.now() - job.startedAt) / HANDOVER_MS;
  const gains = handoverGains(progress);
  job.tail.el.muted = audio.muted;
  job.tail.el.volume = userVolume() * gains.tail;
  setFadeGain(gains.main);
  if (progress >= 1) swap(mixer, job);
}

function fadeStep(mixer: Mixer, job: Job): void {
  const { el } = job.tail;
  const progress = (Date.now() - job.startedAt) / job.durationMs;
  // `paused` without having ended: another app has cut the audio.
  if (progress >= 1 || interrupted(job) || el.ended || el.paused) {
    finish(mixer);
    return;
  }
  el.muted = audio.muted;
  el.volume = Math.min(1, Math.max(0, userVolume() * fadeOut(progress)));
  setFadeGain(fadeIn(progress));
}

const STEPS = { preparing: prepareStep, handover: handoverStep, fading: fadeStep };

function prepare(mixer: Mixer, fade: number): void {
  const job: Job = {
    phase: 'preparing',
    tail: createTail(() => leadInAt(audio.duration, fade)),
    oldId: rt.loadedId,
    pauseSeq: rt.userPauseSeq,
    loadSeq: rt.loadSeq,
    startedAt: 0,
    durationMs: 0,
    owned: null,
  };
  job.timer = setInterval(() => STEPS[job.phase](mixer, job), TICK_MS);
  mixer.job = job;
}

function watch(mixer: Mixer): void {
  if (rt.loadedId !== mixer.doneFor) mixer.doneFor = null;
  if (mixer.job || audio.paused || audio.seeking) return;
  const fade = allowedFade(mixer);
  if (!fade) return;
  if (!inPrepareZone(audio.currentTime, audio.duration, fade)) mixer.doneFor = null;
  else if (mixer.doneFor === null) prepare(mixer, fade);
}

/** Crossfade: the old song keeps playing in a second element while the main one moves on. */
export function attachCrossfade(deps: CrossfadeDeps): void {
  const mixer: Mixer = { deps, job: null, doneFor: null };
  pendingId = null;
  audio.addEventListener('timeupdate', () => watch(mixer));
  // A new source in the main player, even of the same song: its `ended` counts again.
  audio.addEventListener('emptied', () => void (pendingId = null));
}
