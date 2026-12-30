import { beforeEach, describe, expect, it, vi } from 'vitest';

// The player store builds a real <audio> element at import time; give it a tiny fake.
vi.hoisted(() => {
  class FakeAudio {
    src = '';
    currentSrc = '';
    currentTime = 0;
    duration = NaN;
    volume = 1;
    muted = false;
    paused = true;
    preload = '';
    playbackRate = 1;
    defaultPlaybackRate = 1;
    addEventListener() {}
    removeEventListener() {}
    pause() {}
    canPlayType() {
      return '';
    }
    play() {
      return Promise.resolve();
    }
  }
  const g = globalThis as Record<string, unknown>;
  g.Audio = FakeAudio;
  g.window = { addEventListener() {} };
  g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  g.URL = Object.assign(URL, { revokeObjectURL() {} });
});

const media = vi.hoisted(() => ({ resolve: vi.fn(async (_id: unknown) => 'https://x/audio') }));
vi.mock('../src/storage/media', () => ({ resolveAudio: media.resolve }));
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
  return {
    useLibrary: create(() => ({
      tracks: {} as Record<string, { id: string; kind?: string; locations: object }>,
      order: [] as string[],
    })),
  };
});
vi.mock('../src/stores/offline', async () => {
  const { create } = await import('zustand');
  return {
    LISTENED_THRESHOLD: 0.8,
    setProtectedProvider() {},
    useOffline: create(() => ({ entries: {}, scheduleRun() {} })),
  };
});
vi.mock('../src/stores/podcasts', async () => {
  const { create } = await import('zustand');
  return {
    resumePosition: () => 0,
    usePodcasts: create(() => ({ rate: 1, setRate() {} })),
  };
});
vi.mock('../src/stores/prefs', async () => {
  const { create } = await import('zustand');
  return { usePrefs: create(() => ({ dataSaver: false })) };
});
vi.mock('../src/stores/radio', () => ({ catalog: { click: async () => {} } }));
vi.mock('../src/stores/ui', () => ({ toast() {} }));
vi.mock('../src/native/platform', () => ({ isNative: false }));
vi.mock('../src/lib/power', () => ({ mayRotateOfflineNow: () => false }));

import { audio } from '../src/player/runtime';
import type { LocalTrack } from '../src/storage/types';
import { useLibrary } from '../src/stores/library';
import { usePlayer, type PlayContext } from '../src/stores/player';

const STUDY: PlayContext = { label: 'Study', cycleKey: 'study:library' };
const flush = () => new Promise((r) => setTimeout(r, 0));
const state = () => usePlayer.getState();
const initial = state();
const source = ['s1', 's2', 'a', 's3'];

async function next() {
  state().next();
  await flush();
}

/** Plays `a` (with `b` after it) and leaves it loaded at second 42. */
async function playing() {
  state().playTracks(['a', 'b'], 'a', { shuffle: false });
  await flush();
  state().addToQueue(['q1']);
  audio.src = 'loaded';
  audio.currentTime = 42;
  usePlayer.setState({ position: 42, isPlaying: true });
  media.resolve.mockClear();
}

const chain = (shuffle = false) =>
  state().playTracks(source, null, { shuffle, context: STUDY, keepCurrent: true });

beforeEach(() => {
  usePlayer.setState({ ...initial, shuffleCycles: {}, queue: [], contextInfo: null }, true);
  const ids = ['a', 'b', 'q1', 's1', 's2', 's3'];
  useLibrary.setState({
    tracks: Object.fromEntries(
      ids.map((id) => [id, { id, kind: 'song', locations: {} } as unknown as LocalTrack]),
    ),
    order: ids,
  });
  audio.src = '';
  audio.currentTime = 0;
});

describe('playTracks with keepCurrent', () => {
  it('goes on with the loaded song: the queue and then the new list follow it', async () => {
    await playing();
    chain();
    await flush();
    expect(state()).toMatchObject({
      currentId: 'a',
      index: 0,
      context: ['a', 's1', 's2', 's3'],
      original: ['a', 's1', 's2', 's3'],
      queue: ['q1'],
      position: 42,
      mode: 'track',
      contextInfo: STUDY,
    });
    expect(media.resolve).not.toHaveBeenCalled();
    expect(audio.src).toBe('loaded');
    expect(audio.currentTime).toBe(42);
  });

  it('plays the queue and then the source, and can go back', async () => {
    await playing();
    chain();
    await next();
    expect(state().currentId).toBe('q1');
    await next();
    expect(state().currentId).toBe('s1');
    audio.currentTime = 0;
    state().previous();
    await flush();
    expect(state().currentId).toBe('a');
  });

  it('shuffles with the loaded song first and counts it as heard', async () => {
    await playing();
    chain(true);
    expect(state().context[0]).toBe('a');
    expect([...state().context].sort()).toEqual(['a', 's1', 's2', 's3']);
    expect(state().contextShuffled).toBe(true);
    expect(state().shuffleCycles[STUDY.cycleKey!]!.played).toContain('a');
  });

  it('a queued song that is playing becomes the start of the new list', async () => {
    await playing();
    await next();
    expect(state().fromQueue).toBe(true);
    chain();
    expect(state()).toMatchObject({ currentId: 'q1', fromQueue: false, index: 0 });
    await next();
    expect(state().currentId).toBe('s1');
  });

  it('a paused song resumes where it was, without loading again', async () => {
    await playing();
    usePlayer.setState({ isPlaying: false });
    const play = vi.spyOn(audio, 'play');
    chain();
    state().resume();
    await flush();
    expect(play).toHaveBeenCalledTimes(1);
    expect(media.resolve).not.toHaveBeenCalled();
    expect(audio.currentTime).toBe(42);
    play.mockRestore();
  });

  it('with nothing loaded plays the list as always', async () => {
    usePlayer.setState({ mode: 'idle', currentId: null });
    media.resolve.mockClear();
    chain();
    await flush();
    expect(state().currentId).toBe('s1');
    expect(state().context).toEqual(source);
    expect(media.resolve).toHaveBeenCalled();
  });
});
