import { isNative } from '../native/platform';
import { readIcy } from '../native/icy';
import { canUseNetwork } from '../stores/connectivity';
import { usePrefs } from '../stores/prefs';
import { useRadioLive, type RadioFault, type RadioLiveState } from '../stores/radioLive';
import type { usePlayer } from '../stores/player';
import {
  isHlsStation,
  onStreamFailure,
  radioUrl,
  radioWanted,
  reconnectRadio,
} from './radioEngine';
import { createRadioNow } from './radioNow';
import { failed, freshOutage, progressed, waited, type Outage } from './radioReconnect';
import { audio, pauseAudio, resetSource, rt } from './runtime';

/** Keeps a live station sounding: notices that it stopped, tries again and says why it cannot. */

export interface RecoveryDeps {
  now: () => number;
  /** Returns the function that stops it. */
  every: (fn: () => void, ms: number) => () => void;
  online: () => boolean;
  sample: () => { currentTime: number; paused: boolean };
  /** The station is still the current one and the user wants to hear it. */
  wanted: () => boolean;
  /** Another app has the audio. */
  cutWatched: () => boolean;
  reconnect: () => void;
  /** Falls back from https:// to the original http:// address; false if there is none. */
  tryHttp: () => boolean;
  /** Only an http:// address, which this browser blocks. */
  httpOnly: () => boolean;
  /** Keeps showing it as playing and loading while there are retries left. */
  hold: () => void;
  /** Silences the element and shows it as stopped. */
  halt: () => void;
  report: (key: string | null, status: RadioLiveState['status'], fault: RadioFault | null) => void;
}

const TICK_MS = 500;
const STALL_MS = 12_000;
const FIRST_STALL_MS = 20_000;
const NETWORK_WAIT_MS = 10 * 60_000;

type Phase = 'off' | 'watch' | 'wait' | 'offline' | 'failed';

/** One station being kept alive. */
interface Run {
  key: string | null;
  phase: Phase;
  outage: Outage;
  /** Shown as reconnecting. */
  holding: boolean;
  /** `wait`: when to retry. `offline`: since when. */
  mark: number;
  last: { time: number; at: number };
  stopTimer: (() => void) | null;
}

function restartStallClock(run: Run, deps: RecoveryDeps) {
  run.last = { time: deps.sample().currentTime, at: deps.now() };
}

function settle(
  run: Run,
  deps: RecoveryDeps,
  next: Phase,
  status: RadioLiveState['status'],
  fault: RadioFault | null = null,
) {
  run.phase = next;
  run.holding = status === 'reconnecting' || status === 'waitingNetwork';
  if (next === 'off' || next === 'failed') {
    run.stopTimer?.();
    run.stopTimer = null;
  }
  deps.report(run.key, status, fault);
}

function fail(run: Run, deps: RecoveryDeps, fault: RadioFault) {
  settle(run, deps, 'failed', 'failed', fault);
  deps.halt();
}

function waitForNetwork(run: Run, deps: RecoveryDeps) {
  run.mark = deps.now();
  deps.hold();
  settle(run, deps, 'offline', 'waitingNetwork');
}

function handleError(run: Run, deps: RecoveryDeps) {
  if (run.phase !== 'watch' || !deps.wanted()) return;
  if (!deps.online()) return waitForNetwork(run, deps);
  if (deps.tryHttp()) return restartStallClock(run, deps);
  if (!run.outage.heard && deps.httpOnly()) return fail(run, deps, 'httpOnly');
  const result = failed(run.outage, deps.now());
  run.outage = result.outage;
  if ('fault' in result.step) return fail(run, deps, result.step.fault);
  run.mark = deps.now() + result.step.retryInMs;
  deps.hold();
  settle(run, deps, 'wait', 'reconnecting');
}

function retry(run: Run, deps: RecoveryDeps) {
  if (!deps.online()) return waitForNetwork(run, deps);
  run.phase = 'watch';
  restartStallClock(run, deps);
  deps.reconnect();
}

function watchProgress(run: Run, deps: RecoveryDeps) {
  const { currentTime, paused } = deps.sample();
  const now = deps.now();
  if (currentTime > run.last.time && !paused) {
    run.outage = progressed(run.outage, now);
    run.last = { time: currentTime, at: now };
  } else if (currentTime < run.last.time || !deps.wanted()) {
    run.last = { time: currentTime, at: now };
  } else if (now - run.last.at >= (run.outage.heard ? STALL_MS : FIRST_STALL_MS)) {
    handleError(run, deps);
  }
}

function tick(run: Run, deps: RecoveryDeps) {
  if (run.phase === 'watch') return watchProgress(run, deps);
  if (run.phase !== 'wait' && run.phase !== 'offline') return;
  if (!deps.wanted() || deps.cutWatched()) return settle(run, deps, 'off', 'ok');
  const now = deps.now();
  if (run.phase === 'wait') {
    if (now >= run.mark) retry(run, deps);
  } else if (deps.online()) {
    run.outage = waited(run.outage, now - run.mark);
    run.mark = now + TICK_MS;
    settle(run, deps, 'wait', 'reconnecting');
  } else if (now - run.mark >= NETWORK_WAIT_MS) {
    fail(run, deps, 'offline');
  }
}

const newRun = (): Run => ({
  key: null,
  phase: 'off',
  outage: freshOutage,
  holding: false,
  mark: 0,
  last: { time: 0, at: 0 },
  stopTimer: null,
});

export function createRadioRecovery(deps: RecoveryDeps) {
  const run = newRun();

  const cancel = () => {
    if (run.phase !== 'off') settle(run, deps, 'off', 'ok');
  };
  /** The user put station `next` on. */
  const begin = (next: string) => {
    run.key = next;
    run.outage = freshOutage;
    restartStallClock(run, deps);
    run.stopTimer ??= deps.every(() => tick(run, deps), TICK_MS);
    settle(run, deps, 'watch', 'ok');
  };

  return {
    begin,
    cancel,
    error: () => handleError(run, deps),
    /** Retrying or waiting for the network. */
    active: () => run.holding,
    /** Station `next` has to carry on, but there is no network yet. */
    beginOffline(next: string) {
      begin(next);
      run.outage = { ...freshOutage, heard: true }; // it was sounding: insist as in any cut
      waitForNetwork(run, deps);
    },
    sounded() {
      if (run.phase === 'off' || run.phase === 'failed') return;
      run.outage = progressed(run.outage, deps.now());
      restartStallClock(run, deps);
      settle(run, deps, 'watch', 'ok');
    },
    /** The user paused: no more retries. */
    stop() {
      if (!run.holding) return;
      cancel();
      deps.halt();
    },
  };
}

export interface RadioWiring {
  store: Pick<typeof usePlayer, 'getState' | 'setState'>;
  setPlaybackState: (state: 'playing' | 'paused') => void;
  /** Tries the original http:// address after the https:// one failed. */
  tryHttp: () => boolean;
}

function connectNowPlaying() {
  return createRadioNow({
    read: readIcy,
    dataSaver: () => usePrefs.getState().dataSaver,
    hidden: () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
    publish: (key, nowTitle) => {
      const live = useRadioLive.getState();
      if (live.key === key && live.nowTitle !== nowTitle) useRadioLive.setState({ nowTitle });
    },
  });
}

const currentStation = (store: RadioWiring['store']) => {
  const s = store.getState();
  return s.mode === 'radio' ? s.station : null;
};

/** Silences the live station and shows it as stopped. */
function haltRadio({ store, setPlaybackState }: RadioWiring): void {
  rt.loadSeq++;
  resetSource();
  pauseAudio();
  store.setState({ isPlaying: false, buffering: false });
  setPlaybackState('paused');
}

/** One new attempt; what the <audio> element does not report itself goes back to `recovery`. */
function retryStation(
  wiring: RadioWiring,
  url: string | undefined,
  recovery: ReturnType<typeof createRadioRecovery>,
): void {
  const item = currentStation(wiring.store);
  if (!item) return;
  const connecting = reconnectRadio(item, url);
  const seq = rt.loadSeq;
  connecting.catch((err: unknown) => {
    const name = (err as { name?: string } | null)?.name;
    if (seq !== rt.loadSeq || name === 'AbortError') return;
    console.warn('[aske-radio] reconnection failed', err);
    if (name === 'NotAllowedError') {
      recovery.cancel();
      haltRadio(wiring);
    } else if (!audio.error) recovery.error();
  });
}

function reportLive(
  key: string | null,
  status: RadioLiveState['status'],
  fault: RadioFault | null,
): void {
  const other = useRadioLive.getState().key !== key;
  useRadioLive.setState({ key, status, fault, ...(other && { nowTitle: null }) });
}

/** The recovery rules on the real element, clock, network and store. */
function elementDeps(
  wiring: RadioWiring,
  silenceTitle: () => void,
): Omit<RecoveryDeps, 'reconnect'> {
  const { store, setPlaybackState, tryHttp } = wiring;
  return {
    now: () => Date.now(),
    every: (fn, ms) => {
      const id = setInterval(fn, ms);
      return () => clearInterval(id);
    },
    online: () => navigator.onLine,
    sample: () => ({ currentTime: audio.currentTime, paused: audio.paused }),
    wanted: () => currentStation(store)?.key === useRadioLive.getState().key && radioWanted(),
    cutWatched: () => rt.cutWatched(),
    tryHttp: () => canUseNetwork() && tryHttp(),
    httpOnly: () =>
      !isNative &&
      !!currentStation(store)?.streamUrl.startsWith('http://') &&
      location.protocol === 'https:',
    hold: () => {
      silenceTitle();
      store.setState({ isPlaying: true, buffering: true });
      setPlaybackState('playing');
    },
    halt: () => haltRadio(wiring),
    report: reportLive,
  };
}

/** Wires recovery and "what is playing" to the <audio> element and the player store. */
export function attachRadio(wiring: RadioWiring) {
  const now = connectNowPlaying();
  /** Address that sounded, to go straight back to it. */
  let goodUrl: string | undefined;
  const recovery: ReturnType<typeof createRadioRecovery> = createRadioRecovery({
    ...elementDeps(wiring, now.stop),
    reconnect: () => retryStation(wiring, goodUrl, recovery),
  });

  audio.addEventListener('playing', () => {
    const item = currentStation(wiring.store);
    if (!item) return;
    goodUrl = radioUrl();
    rt.triedHttpsUpgrade = false;
    recovery.sounded();
    if (isNative && !isHlsStation(item, goodUrl)) now.play(item.key, goodUrl);
  });
  audio.addEventListener('pause', () => {
    now.stop();
    // Another app cut the music: player/interruption.ts carries on, not us.
    if (!rt.ownPause && !audio.ended && !audio.error) recovery.cancel();
  });
  onStreamFailure(recovery.error);

  return {
    error: recovery.error,
    active: recovery.active,
    cancel() {
      now.stop();
      recovery.cancel();
    },
    stop() {
      now.stop();
      recovery.stop();
    },
    begin(key: string) {
      goodUrl = undefined;
      now.forget();
      recovery.begin(key);
    },
    /** After another app cut the sound: without network yet, it waits instead of giving up. */
    resumeAfterCut() {
      const item = currentStation(wiring.store);
      if (item && !navigator.onLine) recovery.beginOffline(item.key);
      else wiring.store.getState().resume();
    },
  };
}
