import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  class FakeAudio {
    src = '';
    currentSrc = '';
    currentTime = 0;
    duration = NaN;
    volume = 1;
    muted = false;
    paused = true;
    ended = false;
    error: object | null = null;
    preload = '';
    playbackRate = 1;
    defaultPlaybackRate = 1;
    listeners = new Map<string, Array<() => void>>();
    addEventListener(type: string, fn: () => void) {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
    }
    removeEventListener() {}
    emit(type: string) {
      for (const fn of this.listeners.get(type) ?? []) fn();
    }
    pause() {
      if (this.paused) return;
      this.paused = true;
      this.emit('pause');
    }
    canPlayType() {
      return '';
    }
    /** Another app takes the audio while play() is still pending. */
    takenOnPlay = false;
    play() {
      if (this.takenOnPlay) {
        this.takenOnPlay = false;
        this.paused = false;
        this.emit('play');
        this.pause();
        return Promise.reject(Object.assign(new Error('taken'), { name: 'AbortError' }));
      }
      this.paused = false;
      this.ended = false;
      this.emit('play');
      return Promise.resolve();
    }
  }
  const g = globalThis as Record<string, unknown>;
  g.Audio = FakeAudio;
  g.window = { addEventListener() {} };
  g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  g.URL = Object.assign(URL, { revokeObjectURL() {} });
  return {
    toasts: [] as string[],
    watch: [] as boolean[],
    listeners: new Map<string, () => void>(),
  };
});

vi.mock('../src/native/askeNative', () => ({
  AskeNative: {
    watchInterruption: async ({ active }: { active: boolean }) => void h.watch.push(active),
    addListener: async (event: string, listener: () => void) => {
      h.listeners.set(event, listener);
      return { remove: async () => undefined };
    },
    keepAwake: async () => undefined,
  },
}));
vi.mock('../src/storage/media', () => ({
  resolveAudio: async (track: { id: string }) => `https://x/${track.id}`,
}));
vi.mock('../src/stores/connectivity', () => ({ canUseNetwork: () => true }));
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
    useOffline: create(() => ({ ready: true, entries: {}, scheduleRun() {} })),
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
vi.mock('../src/stores/similar', () => ({ findSuggestion: () => undefined }));
vi.mock('../src/native/platform', () => ({ isNative: true }));
vi.mock('../src/lib/power', () => ({ mayRotateOfflineNow: () => false }));

import { audio } from '../src/player/runtime';
import type { LocalTrack } from '../src/storage/types';
import { useLibrary } from '../src/stores/library';
import { usePlayer } from '../src/stores/player';

const fake = audio as unknown as {
  paused: boolean;
  takenOnPlay: boolean;
  ended: boolean;
  error: object | null;
  pause(): void;
  emit(type: string): void;
};
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Another app takes the audio: the element pauses and nobody of ours asked for it. */
const cut = () => fake.pause();
const end = () => h.listeners.get('interruptionEnded')!();
/** Headphones unplugged. */
const unplug = () => h.listeners.get('becomingNoisy')!();

beforeEach(async () => {
  fake.error = null;
  useLibrary.setState({
    tracks: Object.fromEntries(
      ['a', 'b'].map((id) => [
        id,
        { id, kind: 'song', locations: { device: true } } as object as LocalTrack,
      ]),
    ),
    order: [],
  });
  usePlayer.setState({ mode: 'idle', queue: [], repeat: 'off', contextInfo: null });
  usePlayer.getState().playTracks(['a', 'b'], 'a', { shuffle: false });
  await flush();
  h.watch.length = 0;
});

describe('another app cuts the music', () => {
  it('watches once and carries on when the other app stops', () => {
    cut();
    fake.emit('pause');
    expect(h.watch).toEqual([true]);
    end();
    expect(fake.paused).toBe(false);
  });

  it('does not carry on if the user had paused before', () => {
    usePlayer.getState().pause();
    expect(h.watch).toEqual([]);
    end();
    expect(fake.paused).toBe(true);
  });

  it('stops watching if the user pauses during the cut', () => {
    cut();
    usePlayer.getState().pause();
    expect(h.watch).toEqual([true, false]);
    end();
    expect(fake.paused).toBe(true);
  });

  it('stops watching when something else starts playing', async () => {
    cut();
    usePlayer.getState().next();
    await flush();
    expect(h.watch).toEqual([true, false]);
    fake.paused = true;
    end();
    expect(fake.paused).toBe(true);
  });

  it('stops watching on play, and watches again on the next cut', () => {
    cut();
    usePlayer.getState().resume();
    cut();
    expect(h.watch).toEqual([true, false, true]);
  });

  it('does not warn when another app takes the audio as play() starts', async () => {
    usePlayer.getState().pause();
    h.toasts.length = 0;
    fake.takenOnPlay = true;
    usePlayer.getState().resume();
    await flush();
    expect(h.watch).toEqual([true]);
    expect(h.toasts).toEqual([]);
  });

  it('does not count the end of a song or an error', () => {
    fake.ended = true;
    cut();
    fake.ended = false;
    fake.paused = false;
    fake.error = {};
    cut();
    expect(h.watch).toEqual([]);
  });

  it('does not count the end of the list', async () => {
    usePlayer.getState().next();
    await flush();
    h.watch.length = 0;
    fake.ended = true;
    fake.pause();
    fake.emit('ended');
    expect(h.watch).toEqual([]);
    expect(usePlayer.getState().isPlaying).toBe(false);
  });
});

describe('headphones unplugged', () => {
  const silent = () => {
    end();
    expect(fake.paused).toBe(true);
  };

  it('pauses when the event arrives before the element stops', () => {
    unplug();
    expect(fake.paused).toBe(true);
    expect(h.watch).toEqual([]);
    silent();
  });

  it('forgets the cut when the element stopped first', () => {
    cut();
    unplug();
    expect(h.watch).toEqual([true, false]);
    silent();
  });

  it('is not a cut when the element is stopped but its pause event is still to come', () => {
    fake.paused = true;
    unplug();
    fake.emit('pause');
    expect(h.watch).toEqual([]);
    silent();
  });
});
