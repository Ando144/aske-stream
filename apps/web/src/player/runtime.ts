import type Hls from 'hls.js';

/** The single <audio> element of the app session (keeps playing in the background on mobile). */
export const audio = new Audio();
audio.preload = 'auto';

/** Mutable engine state shared by the player modules. */
export const rt: {
  hls: Hls | null;
  objectUrl: string | null;
  loadSeq: number;
  pendingSeek: number | null;
  /** Watchdog reload loading: its errors go back to the watchdog. */
  reloading: boolean;
  listenedMarked: boolean;
  /** The element failed or was given up on: "play" must resolve the source again. */
  broken: boolean;
  /** Song whose source is in the element; until it matches the cursor, currentTime is not its. */
  loadedId: string | null;
  consecutiveErrors: number;
  triedHttpsUpgrade: boolean;
  /** Bumped on every pause the user asked for; loads compare it around their awaits. */
  userPauseSeq: number;
  /** The pause in the element is ours; any other one is another app cutting the music. */
  ownPause: boolean;
  /** Stops waiting for another app to finish (see player/interruption.ts). */
  cancelCut: () => void;
  /** Another app has the audio and we are waiting for it to finish. */
  cutWatched: () => boolean;
} = {
  hls: null,
  objectUrl: null,
  loadSeq: 0,
  pendingSeek: null,
  reloading: false,
  listenedMarked: false,
  broken: false,
  loadedId: null,
  consecutiveErrors: 0,
  triedHttpsUpgrade: false,
  userPauseSeq: 0,
  ownPause: false,
  cancelCut: () => undefined,
  cutWatched: () => false,
};

export function resetSource(): void {
  if (rt.hls) {
    rt.hls.destroy();
    rt.hls = null;
  }
  if (rt.objectUrl) {
    URL.revokeObjectURL(rt.objectUrl);
    rt.objectUrl = null;
  }
}

/** Every pause of the main element made by the app goes through here. */
export function pauseAudio(): void {
  if (!audio.paused) rt.ownPause = true;
  audio.pause();
}

/** Pause asked by the user (not by the system or the watchdog). */
export function userPause(): void {
  rt.userPauseSeq++;
  rt.cancelCut();
  // Even if the element has already stopped: its 'pause' event may still be to come.
  rt.ownPause = true;
  pauseAudio();
}
