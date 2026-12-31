import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoAction, AutoBridge } from '../src/native/auto';

const player = vi.hoisted(() => {
  type L = (s: Record<string, unknown>) => void;
  const listeners = new Set<L>();
  const state: Record<string, unknown> = {
    mode: 'idle',
    currentId: null,
    isPlaying: false,
    position: 0,
    rate: 1,
    station: null,
    resume: vi.fn(),
    pause: vi.fn(),
    next: vi.fn(),
    previous: vi.fn(),
    seek: vi.fn(),
    playTracks: vi.fn(),
  };
  return {
    state,
    store: {
      getState: () => state,
      subscribe: (l: L) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
    },
    set(patch: Record<string, unknown>) {
      Object.assign(state, patch);
      listeners.forEach((l) => l(state));
    },
  };
});
const lib = vi.hoisted(() => {
  type L = (s: Record<string, unknown>) => void;
  const listeners = new Set<L>();
  const state: Record<string, unknown> = { tracks: {}, playlists: [] };
  return {
    store: {
      getState: () => state,
      subscribe: (l: L) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
    },
    set(patch: Record<string, unknown>) {
      Object.assign(state, patch);
      listeners.forEach((l) => l(state));
    },
  };
});

vi.mock('../src/telemetry/usage', () => ({ countFeature: vi.fn() }));
vi.mock('../src/stores/player', () => ({ usePlayer: player.store }));
vi.mock('../src/stores/library', () => ({ useLibrary: lib.store }));
vi.mock('../src/stores/radio', () => ({
  useRadio: { getState: () => ({ stations: [], loaded: true }), subscribe: () => () => {} },
  stationToItem: vi.fn(),
}));
vi.mock('../src/stores/similar', () => ({
  findSuggestion: () => undefined,
  useSimilar: () => undefined,
}));
vi.mock('../src/storage/media', () => ({ resolveCoverDataUrl: vi.fn() }));
vi.mock('../src/native/platform', () => ({ isNative: false }));

import { startAutoSync } from '../src/auto/sync';

function fakeBridge() {
  let onAction: (a: AutoAction) => void = () => {};
  let onConnection: (c: boolean) => void = () => {};
  const bridge: AutoBridge = {
    setTree: vi.fn().mockResolvedValue(undefined),
    setNowPlaying: vi.fn().mockResolvedValue(undefined),
    setPlayback: vi.fn().mockResolvedValue(undefined),
    onAction: (cb) => ((onAction = cb), () => {}),
    onConnection: (cb) => ((onConnection = cb), () => {}),
  };
  return {
    bridge,
    action: (a: AutoAction) => onAction(a),
    connect: (c: boolean) => onConnection(c),
  };
}

const tracks = {
  a: { id: 'a', title: 'Song A', artist: 'X', album: 'Al', durationMs: 1000, kind: 'music' },
  b: { id: 'b', title: 'Song B', artist: 'Y', album: '', durationMs: 2000, kind: 'music' },
};

describe('startAutoSync', () => {
  let stop: () => void;
  let fake: ReturnType<typeof fakeBridge>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    lib.set({
      tracks,
      playlists: [{ id: 'p1', name: 'Mix', trackIds: ['a', 'b', 'gone'], pinnedAt: 1 }],
    });
    player.set({ mode: 'idle', currentId: null, isPlaying: false, position: 0 });
    fake = fakeBridge();
    stop = startAutoSync({ bridge: fake.bridge });
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
  });

  it('plays a playlist item with the playlist list', () => {
    fake.action({ action: 'playItem', mediaId: 'pl:p1:b' });
    expect(player.state.playTracks).toHaveBeenCalledWith(['a', 'b'], 'b', {
      context: { label: 'Mix', path: '/playlist/p1' },
    });
  });

  it('asks to sound on play and on "resume", whatever the store says', () => {
    player.set({ mode: 'track', currentId: 'a', isPlaying: true });
    fake.action({ action: 'play' });
    fake.action({ action: 'playItem', mediaId: 'resume' });
    expect(player.state.resume).toHaveBeenCalledTimes(2);
  });

  it('forwards pause, next and seek to the player', () => {
    fake.action({ action: 'pause' });
    fake.action({ action: 'next' });
    fake.action({ action: 'seek', positionMs: 12000 });
    expect(player.state.pause).toHaveBeenCalled();
    expect(player.state.next).toHaveBeenCalled();
    expect(player.state.seek).toHaveBeenCalledWith(12);
  });

  it('pushes now playing when the song changes', () => {
    player.set({ mode: 'track', currentId: 'a', isPlaying: true });
    expect(fake.bridge.setNowPlaying).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Song A', artist: 'X', durationMs: 1000 }),
    );
    expect(fake.bridge.setPlayback).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'playing' }),
    );
  });

  it('pushes the tree once on start, in case the car is already connected', () => {
    expect(fake.bridge.setTree).toHaveBeenCalledTimes(1);
  });

  it('pushes the tree when the car connects', () => {
    fake.connect(true);
    const tree = vi.mocked(fake.bridge.setTree).mock.calls[0]![0];
    expect(tree.root.map((i) => i.id)).toEqual(['resume', 'pl:p1']);
  });
});
