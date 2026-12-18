import type {
  AutoAction,
  AutoBridge,
  AutoNowPlaying,
  AutoPlayback,
  AutoTree,
} from '../../src/native/auto';

interface FakeAuto {
  emit(action: AutoAction): void;
  connect(connected: boolean): void;
  tree: AutoTree | null;
  nowPlaying: AutoNowPlaying | null;
  playback: AutoPlayback | null;
}

declare global {
  interface Window {
    __fakeAuto?: FakeAuto;
  }
}

const actionListeners = new Set<(a: AutoAction) => void>();
const connectionListeners = new Set<(c: boolean) => void>();

// Looked up on every call: another fake (downloader) creates __fakeNative when it loads.
function log(call: string): void {
  const w = window as unknown as { __fakeNative?: { calls: string[] } };
  (w.__fakeNative ??= { calls: [] }).calls.push(call);
}

const state: FakeAuto = {
  emit: (action) => actionListeners.forEach((cb) => cb(action)),
  connect: (connected) => connectionListeners.forEach((cb) => cb(connected)),
  tree: null,
  nowPlaying: null,
  playback: null,
};
window.__fakeAuto = state;

/** In-memory stand-in for Android Auto: tests read what was sent and emit car actions. */
export const autoBridge: AutoBridge = {
  setTree: async (tree) => {
    state.tree = tree;
    log('auto setTree');
  },
  setNowPlaying: async (info) => {
    state.nowPlaying = info;
    log('auto setNowPlaying');
  },
  setPlayback: async (p) => {
    state.playback = p;
    log('auto setPlayback');
  },
  onAction: (cb) => {
    actionListeners.add(cb);
    return () => void actionListeners.delete(cb);
  },
  onConnection: (cb) => {
    connectionListeners.add(cb);
    return () => void connectionListeners.delete(cb);
  },
};
