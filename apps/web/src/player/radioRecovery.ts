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

export function createRadioRecovery(deps: RecoveryDeps) {
  let key: string | null = null;
  let phase: Phase = 'off';
  let outage: Outage = freshOutage;
  /** Shown as reconnecting. */
  let holding = false;
  /** `wait`: when to retry. `offline`: since when. */
  let mark = 0;
  let last = { time: 0, at: 0 };
  let stopTimer: (() => void) | null = null;

  const restartStallClock = () => {
    last = { time: deps.sample().currentTime, at: deps.now() };
  };

  function settle(next: Phase, status: RadioLiveState['status'], fault: RadioFault | null = null) {
    phase = next;
    holding = status === 'reconnecting' || status === 'waitingNetwork';
    if (next === 'off' || next === 'failed') {
      stopTimer?.();
      stopTimer = null;
    }
    deps.report(key, status, fault);
  }

  function fail(fault: RadioFault) {
    settle('failed', 'failed', fault);
    deps.halt();
  }

  function waitForNetwork() {
    mark = deps.now();
    deps.hold();
    settle('offline', 'waitingNetwork');
  }

  function error() {
    if (phase !== 'watch' || !deps.wanted()) return;
    if (!deps.online()) return waitForNetwork();
    if (deps.tryHttp()) return restartStallClock();
    if (!outage.heard && deps.httpOnly()) return fail('httpOnly');
    const result = failed(outage, deps.now());
    outage = result.outage;
    if ('fault' in result.step) return fail(result.step.fault);
    mark = deps.now() + result.step.retryInMs;
    deps.hold();
    settle('wait', 'reconnecting');
  }

  function retry() {
    if (!deps.online()) return waitForNetwork();
    phase = 'watch';
    restartStallClock();
    deps.reconnect();
  }

  function watchProgress() {
    const { currentTime, paused } = deps.sample();
    const now = deps.now();
    if (currentTime > last.time && !paused) {
      outage = progressed(outage, now);
      last = { time: currentTime, at: now };
    } else if (currentTime < last.time || !deps.wanted()) {
      last = { time: currentTime, at: now };
    } else if (now - last.at >= (outage.heard ? STALL_MS : FIRST_STALL_MS)) {
      error();
    }
  }

  function tick() {
    if (phase === 'watch') return watchProgress();
    if (phase !== 'wait' && phase !== 'offline') return;
    if (!deps.wanted() || deps.cutWatched()) return settle('off', 'ok');
    const now = deps.now();
    if (phase === 'wait') {
      if (now >= mark) retry();
    } else if (deps.online()) {
      outage = waited(outage, now - mark);
      mark = now + TICK_MS;
      settle('wait', 'reconnecting');
    } else if (now - mark >= NETWORK_WAIT_MS) {
      fail('offline');
    }
  }

  const cancel = () => {
    if (phase !== 'off') settle('off', 'ok');
  };

  return {
    error,
    cancel,
    /** Retrying or waiting for the network. */
    active: () => holding,
    /** The user put station `next` on. */
    begin(next: string) {
      key = next;
      outage = freshOutage;
      restartStallClock();
      stopTimer ??= deps.every(tick, TICK_MS);
      settle('watch', 'ok');
    },
    sounded() {
      if (phase === 'off' || phase === 'failed') return;
      outage = progressed(outage, deps.now());
      restartStallClock();
      settle('watch', 'ok');
    },
    /** The user paused: no more retries. */
    stop() {
      if (!holding) return;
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
  };
}
