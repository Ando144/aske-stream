/**
 * "Make it sound" with one silent retry: the first play() after a long pause can fail (expired
 * connection, audio focus), and loading the song again usually fixes it.
 */

export interface PlayRetryDeps {
  play: () => Promise<void>;
  /** Loads the current song again at the same second and plays it; rejects if it cannot sound. */
  reload: () => Promise<void>;
  /** Changes with every load. */
  loadSeq: () => number;
  /** Changes with every pause the user asks for. */
  userPauseSeq: () => number;
  /** The element raised its `error` event, which already retries or warns. */
  elementFailed: () => boolean;
  /** It cannot sound: tell the user. */
  giveUp: () => void;
}

export async function playOrReload(deps: PlayRetryDeps): Promise<void> {
  const pauseSeq = deps.userPauseSeq();
  let loadSeq = deps.loadSeq();
  /** Interrupted, or handled elsewhere: nothing to do here. */
  const superseded = (error: unknown) =>
    (error as { name?: string } | null)?.name === 'AbortError' ||
    deps.elementFailed() ||
    deps.loadSeq() !== loadSeq ||
    deps.userPauseSeq() !== pauseSeq;
  try {
    return await deps.play();
  } catch (error) {
    if (superseded(error)) return;
    console.warn('[aske-play] play failed, loading the song again', error);
  }
  try {
    const reloading = deps.reload();
    loadSeq = deps.loadSeq(); // the retry is a load of its own
    await reloading;
  } catch (error) {
    if (superseded(error)) return;
    console.warn('[aske-play] play failed again', error);
    deps.giveUp();
  }
}
