import { t } from '../i18n';
import { toast } from '../stores/ui';
import { audio, rt } from './runtime';

/**
 * play() with one silent retry: the first one after a long pause can fail (expired connection,
 * audio focus), and loading the song or station again usually fixes it.
 */

export interface PlayRetryDeps {
  play: () => Promise<void>;
  /** Loads what is playing again and plays it; rejects if it cannot sound. */
  reload: () => Promise<void>;
  /** Changes with every load. */
  loadSeq: () => number;
  /** Changes with every pause the user asks for. */
  userPauseSeq: () => number;
  /** The element raised its `error` event, which already retries or warns. */
  elementFailed: () => boolean;
  /** The user asked for it just now. */
  asked: boolean;
  /** Stopped, and no cut is being watched: nothing else will carry on. */
  stranded: () => boolean;
  /** It cannot sound until the user taps play: show it as paused. */
  blocked: () => void;
  /** It cannot sound: tell the user. */
  giveUp: () => void;
}

const named = (error: unknown, name: string) => (error as { name?: string } | null)?.name === name;

export async function playOrReload(deps: PlayRetryDeps): Promise<void> {
  const pauseSeq = deps.userPauseSeq();
  let loadSeq = deps.loadSeq();
  /** True if there is nothing left to do about this failure. */
  const settled = (error: unknown) => {
    if (deps.loadSeq() !== loadSeq || deps.userPauseSeq() !== pauseSeq) return true;
    if (deps.elementFailed()) return true;
    // Interrupted by a pause that is not the user's: reloading would fight it.
    if (named(error, 'AbortError')) {
      if (deps.stranded()) {
        console.warn('[aske-play] play was interrupted', error);
        deps.giveUp();
      }
      return true;
    }
    return false;
  };
  try {
    return await deps.play();
  } catch (error) {
    if (settled(error)) return;
    console.warn('[aske-play] play failed', error);
    // Autoplay blocked by the browser: a reload would be blocked too.
    if (!deps.asked && named(error, 'NotAllowedError')) return deps.blocked();
  }
  try {
    const reloading = deps.reload();
    loadSeq = deps.loadSeq(); // the retry is a load of its own
    await reloading;
  } catch (error) {
    if (settled(error)) return;
    console.warn('[aske-play] play failed again', error);
    deps.giveUp();
  }
}

/** `playOrReload` for the main element; `stopped` shows the player as paused. */
export function createRetryingPlay(stopped: () => void) {
  return (asked: boolean, reload: () => Promise<void>) =>
    void playOrReload({
      play: () => audio.play(),
      reload,
      asked,
      loadSeq: () => rt.loadSeq,
      userPauseSeq: () => rt.userPauseSeq,
      elementFailed: () => !!audio.error,
      stranded: () => audio.paused && !rt.cutWatched(),
      blocked: stopped,
      giveUp: () => {
        stopped();
        toast(t('toast.playbackError'), 'error');
      },
    });
}
