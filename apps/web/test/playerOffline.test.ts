import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalTrack } from '../src/storage/types';

const h = vi.hoisted(() => {
  const shared = {
    online: true,
    resolved: [] as string[],
    toasts: [] as string[],
    storage: new Map<string, string>(),
    stall: {} as { reloadCurrent: () => void; skip: () => void; onGiveUp: () => void },
    listeners: new Map<string, Array<() => void>>(),
    emit(event: string) {
      for (const fn of shared.listeners.get(event) ?? []) fn();
    },
  };
  class FakeAudio {
    src = '';
    currentTime = 0;
    duration = NaN;
    volume = 1;
    muted = false;
    paused = true;
    ended = false;
    error: { code: number } | null = null;
    preload = '';
    playbackRate = 1;
    defaultPlaybackRate = 1;
    get currentSrc() {
      return this.src;
    }
    addEventListener(event: string, fn: () => void) {
      shared.listeners.set(event, [...(shared.listeners.get(event) ?? []), fn]);
    }
    removeEventListener() {}
    pause() {
      this.paused = true;
    }
    play() {
      this.paused = false;
      return Promise.resolve();
    }
  }
  const g = globalThis as Record<string, unknown>;
  g.Audio = FakeAudio;
  g.window = { addEventListener() {} };
  g.localStorage = {
    getItem: (k: string) => shared.storage.get(k) ?? null,
    setItem: (k: string, v: string) => void shared.storage.set(k, v),
    removeItem: (k: string) => void shared.storage.delete(k),
  };
  g.URL = Object.assign(URL, { revokeObjectURL() {} });
  return shared;
});

vi.mock('../src/storage/media', () => ({
  resolveAudio: async (track: LocalTrack, cached: boolean) => {
    h.resolved.push(track.id);
    if (track.locations.device || cached) return `https://local/${track.id}`;
    return track.locations.cloudflare && h.online ? `https://cloud/${track.id}` : null;
  },
}));
vi.mock('../src/stores/connectivity', () => ({ canUseNetwork: () => h.online }));
vi.mock('../src/player/stallRecovery', () => ({
  attachStallRecovery: (_audio: unknown, deps: typeof h.stall) => {
    h.stall = deps;
    return { retryNow() {} };
  },
}));
vi.mock('../src/player/mediaSession', () => ({
  createMediaSession: () => ({
    keepAwake() {},
    renewAwake() {},
    setPlaybackState() {},
    updatePositionState() {},
    updateMediaSession() {},
    setStalled() {},
    setRetryHandler() {},
  }),
}));
vi.mock('../src/stores/library', async () => {
  const { create } = await import('zustand');
  return { useLibrary: create(() => ({ loaded: true, tracks: {}, order: [] })) };
});
vi.mock('../src/stores/offline', async () => {
  const { create } = await import('zustand');
  return {
    LISTENED_THRESHOLD: 0.8,
    setProtectedProvider() {},
    useOffline: create(() => ({
      ready: true,
      entries: {},
      scheduleRun() {},
      markListened() {},
    })),
  };
});
vi.mock('../src/stores/podcasts', async () => {
  const { create } = await import('zustand');
  return {
    resumePosition: () => 0,
    usePodcasts: create(() => ({ rate: 1, setRate() {}, save() {} })),
  };
});
vi.mock('../src/stores/prefs', async () => {
  const { create } = await import('zustand');
  return { usePrefs: create(() => ({ dataSaver: false })) };
});
vi.mock('../src/stores/radio', () => ({ catalog: { click: async () => {} } }));
vi.mock('../src/stores/ui', () => ({ toast: (msg: string) => void h.toasts.push(msg) }));
vi.mock('../src/native/platform', () => ({ isNative: false }));
vi.mock('../src/lib/power', () => ({ mayRotateOfflineNow: () => false }));

import { audio, rt } from '../src/player/runtime';
import { useLibrary } from '../src/stores/library';
import { useOffline } from '../src/stores/offline';
import { usePlayer } from '../src/stores/player';
import { t } from '../src/i18n';

const flush = () => new Promise((r) => setTimeout(r, 5));
const state = () => usePlayer.getState();
const fake = audio as unknown as { src: string; paused: boolean; error: unknown };

function library(local: string[], cloud: string[]) {
  const make = (id: string, locations: object) => [
    id,
    { id, title: id.toUpperCase(), kind: 'song', locations },
  ];
  useLibrary.setState({
    tracks: Object.fromEntries([
      ...local.map((id) => make(id, { device: true })),
      ...cloud.map((id) => make(id, { cloudflare: id })),
    ]),
  });
}

function at(currentId: string, context: string[], queue: string[] = []) {
  usePlayer.setState({
    mode: 'track',
    currentId,
    context,
    original: context,
    index: context.indexOf(currentId),
    fromQueue: false,
    queue,
    repeat: 'off',
    contextShuffled: false,
    contextInfo: null,
    isPlaying: false,
    position: 0,
  });
}

beforeEach(() => {
  h.online = true;
  h.resolved.length = 0;
  h.toasts.length = 0;
  h.storage.clear();
  fake.src = '';
  fake.paused = true;
  fake.error = null;
  audio.currentTime = 0;
  rt.broken = false;
  rt.pendingSeek = null;
  rt.consecutiveErrors = 0;
  useLibrary.setState({ loaded: true });
  useOffline.setState({ ready: true, entries: {} });
});

describe('play before the library has loaded', () => {
  it('waits, then plays the saved song at the saved second without touching the lists', async () => {
    useLibrary.setState({ loaded: false, tracks: {} });
    useOffline.setState({ ready: false });
    at('b', ['a', 'b', 'c'], ['q1', 'q2']);
    usePlayer.setState({ position: 42 });
    state().togglePlay();
    await flush();
    expect(h.resolved).toEqual([]);
    expect(state().queue).toEqual(['q1', 'q2']);

    library(['a', 'b', 'c', 'q1', 'q2'], []);
    useLibrary.setState({ loaded: true });
    useOffline.setState({ ready: true });
    await flush();
    expect(fake.src).toBe('https://local/b');
    expect(rt.pendingSeek).toBe(42);
    expect(state()).toMatchObject({ currentId: 'b', index: 1, queue: ['q1', 'q2'] });
  });
});

describe('with network, when a song cannot be found', () => {
  beforeEach(() => {
    h.online = true;
  });

  function withBroken(local: string[], broken: string[]) {
    library(local, broken);
    const tracks = { ...useLibrary.getState().tracks };
    for (const id of broken) tracks[id] = { ...tracks[id]!, locations: {} as never };
    useLibrary.setState({ tracks });
  }

  it('does not blame the connection when nothing can play', async () => {
    withBroken([], ['a', 'b']);
    at('a', ['a', 'b']);
    state().togglePlay();
    await flush();
    expect(h.toasts).toEqual([t('playback.nothingPlayable')]);
  });

  it('does not blame the connection when it skips a song', async () => {
    withBroken(['b'], ['a']);
    at('a', ['a', 'b']);
    state().togglePlay();
    await flush();
    expect(state().currentId).toBe('b');
    expect(h.toasts).toEqual([t('playback.skippedUnavailable', { title: 'A' })]);
  });
});

describe('without network', () => {
  beforeEach(() => {
    h.online = false;
  });

  it('with nothing local, play changes nothing, pauses and warns once', async () => {
    library([], ['a', 'b', 'q1']);
    at('a', ['a', 'b'], ['q1']);
    state().togglePlay();
    await flush();
    expect(state()).toMatchObject({ currentId: 'a', index: 0, queue: ['q1'], isPlaying: false });
    expect(h.toasts).toEqual([t('playback.nothingOffline')]);
    expect(rt.broken).toBe(true);
  });

  it('skips to the first queued song that is on the phone and keeps the others queued', async () => {
    library(['q2', 'c'], ['a', 'q1']);
    at('a', ['a', 'c'], ['q1', 'q2']);
    state().togglePlay();
    await flush();
    expect(state()).toMatchObject({ currentId: 'q2', fromQueue: true, queue: ['q1'] });
    expect(state().context).toEqual(['a', 'c']);
    expect(h.toasts).toEqual([t('playback.skippedOffline', { title: 'A' })]);
  });

  it('then goes on with the list; an offline cache entry counts as a copy', async () => {
    library([], ['a', 'b', 'c', 'q1']);
    useOffline.setState({ entries: { c: {} } as never });
    at('a', ['a', 'b', 'c'], ['q1']);
    state().togglePlay();
    await flush();
    expect(state()).toMatchObject({ currentId: 'c', index: 2, queue: ['q1'] });
    expect(state().context).toEqual(['a', 'b', 'c']);
  });

  it('next onto a queued song that needs internet leaves it in its place', async () => {
    library(['a', 'q2'], ['q1']);
    at('a', ['a'], ['q1', 'q2']);
    state().next();
    await flush();
    expect(state()).toMatchObject({ currentId: 'q2', queue: ['q1'] });
  });

  it('next with nothing playable ahead restores the previous cursor and queue', async () => {
    library(['a'], ['q1', 'b']);
    at('a', ['a', 'b'], ['q1']);
    state().next();
    await flush();
    expect(state()).toMatchObject({ currentId: 'a', index: 0, fromQueue: false, queue: ['q1'] });
  });

  it('playing a queued song that needs internet puts it back where it was', async () => {
    library(['a', 'c'], ['q2']);
    at('a', ['a', 'c'], ['q1', 'q2', 'q3']);
    state().playFromQueue(1);
    await flush();
    expect(state().queue).toEqual(['q1', 'q2', 'q3']);
    expect(state().currentId).toBe('c');
  });

  it('a reload without source skips with a notice', async () => {
    library(['b'], ['a']);
    at('a', ['a', 'b']);
    usePlayer.setState({ isPlaying: true });
    h.stall.reloadCurrent();
    await flush();
    expect(state().currentId).toBe('b');
    expect(h.toasts).toEqual([t('playback.skippedOffline', { title: 'A' })]);
  });

  it('the watchdog skip action moves to the next song on the phone', async () => {
    library(['a', 'b'], []);
    at('a', ['a', 'b']);
    h.stall.skip();
    await flush();
    expect(state().currentId).toBe('b');
    expect(fake.paused).toBe(false);
  });
});

describe('play after a failure', () => {
  it('resolves the source again after giving up with nowhere to go', async () => {
    library([], ['a']);
    at('a', ['a']);
    fake.src = 'https://cloud/dead';
    h.stall.onGiveUp();
    await flush();
    expect(rt.broken).toBe(true);
    h.resolved.length = 0;
    state().togglePlay();
    await flush();
    expect(h.resolved).toEqual(['a']);
    expect(fake.src).toBe('https://cloud/a');
  });

  it('resolves the source again after an element error', async () => {
    library([], ['a']);
    at('a', ['a']);
    fake.src = 'https://cloud/dead';
    fake.error = { code: 4 };
    h.emit('error');
    expect(rt.broken).toBe(true);
    state().togglePlay();
    await flush();
    expect(h.resolved).toEqual(['a']);
  });

  it('clears the broken flag once audio is playing', () => {
    rt.broken = true;
    h.emit('playing');
    expect(rt.broken).toBe(false);
  });
});

describe('persistence', () => {
  it('saves the second in player-pos on pause', () => {
    library(['a'], []);
    at('a', ['a']);
    rt.loadedId = 'a';
    audio.currentTime = 73;
    h.emit('pause');
    expect(JSON.parse(h.storage.get('aske:player-pos')!)).toEqual({ id: 'a', at: 73 });
  });

  it('saves the cursor as soon as it changes', () => {
    library(['a', 'b'], []);
    at('a', ['a', 'b']);
    state().next();
    expect(JSON.parse(h.storage.get('aske:player-v2')!)).toMatchObject({
      currentId: 'b',
      index: 1,
      position: 0,
    });
  });

  it('a restart recovers song, second, queue, list and shuffle rounds', async () => {
    const shuffleCycles = { library: { key: 'library', played: ['a'], seed: 7, at: 1 } };
    const saved = {
      currentId: 'b',
      fromQueue: false,
      queue: ['q1', 'q2'],
      context: ['c', 'b', 'a'],
      original: ['a', 'b', 'c'],
      index: 1,
      shuffle: true,
      repeat: 'all',
      position: 10,
      contextInfo: null,
      shuffleCycles,
    };
    h.storage.set('aske:player-v2', JSON.stringify(saved));
    h.storage.set('aske:player-pos', JSON.stringify({ id: 'b', at: 97 }));
    vi.resetModules();
    const fresh = await import('../src/stores/player');
    const { shuffle: _shuffle, position: _position, ...lists } = saved;
    expect(fresh.usePlayer.getState()).toMatchObject({
      ...lists,
      contextShuffled: true,
      position: 97,
    });
  });

  it('ignores a saved second that belongs to another song', async () => {
    h.storage.set('aske:player-v2', JSON.stringify({ currentId: 'b', position: 10 }));
    h.storage.set('aske:player-pos', JSON.stringify({ id: 'z', at: 97 }));
    vi.resetModules();
    const fresh = await import('../src/stores/player');
    expect(fresh.usePlayer.getState().position).toBe(10);
  });
});

describe('saved suggestion whose temporary file is gone', () => {
  it('plays again from the saved copy, on the phone, cached or in the cloud', async () => {
    const { canPlayNow, sourceFor } = await import('../src/player/target');
    for (const [locations, cached] of [
      [{ device: true }, false],
      [{ drive: true }, true],
      [{ cloudflare: true }, false],
    ] as const) {
      const copy = { id: 's1', source: 'youtube', sourceRef: 'v', locations };
      useLibrary.setState({ tracks: { s1: copy as unknown as LocalTrack } });
      useOffline.setState({ entries: cached ? { s1: {} as never } : {} });
      expect(canPlayNow('sg-v')).toBe(true);
      expect(await sourceFor('sg-v')).toMatch(/s1$/);
    }
    useOffline.setState({ entries: {} });
  });
});
