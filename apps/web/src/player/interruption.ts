import type { AskeNativePlugin } from '../native/askeNative';
import type { PlayerState } from './types';

/**
 * Carries on after another app cut the music. A pause that is not ours, nor the end of a song, nor
 * an error, is a cut; the native side says when that app has stopped sounding.
 */

export interface InterruptionDeps {
  /** Only the Android app can tell what the rest of the phone is playing. */
  enabled: boolean;
  audio: Pick<HTMLAudioElement, 'addEventListener' | 'paused' | 'ended' | 'error'>;
  ownPause: () => boolean;
  loadSeq: () => number;
  userPauseSeq: () => number;
  /** The song or station that would carry on; null if there is nothing to. */
  playingKey: () => string | null;
  resume: () => void;
  /** A pause asked by the user. */
  pause: () => void;
  native: Pick<AskeNativePlugin, 'watchInterruption' | 'addListener'>;
}

interface Cut {
  key: string;
  loadSeq: number;
  userPauseSeq: number;
}

export function playingKey(
  s: Pick<PlayerState, 'mode' | 'currentId' | 'station' | 'preparingId'>,
): string | null {
  if (s.mode === 'idle' || s.preparingId) return null;
  return s.mode === 'radio' ? `radio|${s.station?.key}` : `track|${s.currentId}`;
}

const report = (error: unknown) => console.warn('[aske-interruption]', error);

export interface CutControls {
  /** Forgets the current cut. */
  cancelCut: () => void;
  cutWatched: () => boolean;
}

export function attachInterruption(deps: InterruptionDeps): CutControls {
  if (!deps.enabled) return { cancelCut: () => undefined, cutWatched: () => false };
  const { audio, native } = deps;
  const watch = (active: boolean) => void native.watchInterruption({ active }).catch(report);
  let cut: Cut | null = null;

  const cancel = () => {
    if (!cut) return;
    cut = null;
    watch(false);
  };

  // Registered before the first watch, so the event cannot be missed.
  void native
    .addListener('interruptionEnded', () => {
      const ended = cut;
      cut = null; // the native side has already stopped watching
      const untouched =
        ended !== null &&
        audio.paused &&
        deps.playingKey() === ended.key &&
        deps.loadSeq() === ended.loadSeq &&
        deps.userPauseSeq() === ended.userPauseSeq;
      if (untouched) deps.resume();
    })
    .catch(report);
  // Headphones unplugged: never carry on through the speaker.
  void native.addListener('becomingNoisy', () => deps.pause()).catch(report);

  audio.addEventListener('pause', () => {
    // Watching again would restart the native time limits: once per cut.
    if (cut || !audio.paused || audio.ended || audio.error || deps.ownPause()) return;
    const key = deps.playingKey();
    if (!key) return;
    cut = { key, loadSeq: deps.loadSeq(), userPauseSeq: deps.userPauseSeq() };
    watch(true);
  });
  audio.addEventListener('play', cancel);

  return { cancelCut: cancel, cutWatched: () => cut !== null };
}
