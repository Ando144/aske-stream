import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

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

vi.mock('../src/storage/media', () => ({ resolveAudio: async () => 'https://x/audio' }));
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
      playlists: [] as object[],
      loaded: true,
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

import type { Playlist } from '@aske/shared';
import type { LocalTrack } from '../src/storage/types';
import { useLibrary } from '../src/stores/library';
import { usePlayer, type PlayContext } from '../src/stores/player';

const ALL: PlayContext = { label: 'Todo', live: 'library', cycleKey: 'library' };
const flush = () => new Promise((r) => setTimeout(r, 0));
const tracksOf = (list: string[]) =>
  Object.fromEntries(
    list.map((id) => [
      id,
      { id, kind: 'song', likedAt: null, locations: {} } as unknown as LocalTrack,
    ]),
  );
const playlist = (id: string, trackIds: string[], hiddenFromLibrary = false): Playlist => ({
  id,
  name: id,
  description: '',
  trackIds,
  createdAt: 1,
  updatedAt: 1,
  hiddenFromLibrary,
});
const setLibrary = (order: string[], playlists: Playlist[] = []) =>
  useLibrary.setState({ tracks: tracksOf(order), order, playlists });
const play = async (list: string[], shuffle = false) => {
  usePlayer.getState().playTracks(list, null, { shuffle, context: ALL });
  await flush();
};

beforeEach(() => {
  usePlayer.setState({ context: [], original: [], contextInfo: null, shuffleCycles: {} });
  setLibrary([]);
});

describe('live library list and hidden playlists', () => {
  it('does not add a song that is only in hidden playlists', async () => {
    setLibrary(['a', 'b']);
    await play(['a', 'b']);
    setLibrary(['h', 'a', 'b'], [playlist('p', ['h'], true)]);
    expect(usePlayer.getState().context).toEqual(['a', 'b']);
    expect(usePlayer.getState().original).toEqual(['a', 'b']);
  });

  it('adds it when it is also in a normal playlist', async () => {
    setLibrary(['a', 'b']);
    await play(['a', 'b']);
    setLibrary(['h', 'a', 'b'], [playlist('p', ['h'], true), playlist('q', ['h'])]);
    expect(usePlayer.getState().context).toEqual(['a', 'b', 'h']);
  });
});

describe('live library list when playlists change', () => {
  const upsertTracks = (order: string[]) => useLibrary.setState({ tracks: tracksOf(order), order });
  const addToPlaylist = (pl: Playlist) => useLibrary.setState({ playlists: [pl] });

  it('drops a download that reaches its hidden playlist after entering the library', async () => {
    setLibrary(['a', 'b'], [playlist('p', [], true)]);
    await play(['a', 'b']);
    upsertTracks(['h', 'a', 'b']);
    expect(usePlayer.getState().context).toContain('h');
    addToPlaylist(playlist('p', ['h'], true));
    expect(usePlayer.getState().context).toEqual(['a', 'b']);
    expect(usePlayer.getState().original).toEqual(['a', 'b']);
  });

  it('drops the upcoming songs of a playlist hidden while the list plays', () => {
    setLibrary(['a', 'b', 'c', 'd'], [playlist('p', ['a', 'b', 'd'])]);
    usePlayer.setState({
      currentId: 'b',
      index: 1,
      context: ['a', 'b', 'c', 'd'],
      original: ['a', 'b', 'c', 'd'],
      contextInfo: ALL,
    });
    addToPlaylist(playlist('p', ['a', 'b', 'd'], true));
    expect(usePlayer.getState().context).toEqual(['a', 'b', 'c']);
    expect(usePlayer.getState().original).toEqual(['a', 'b', 'c']);
    expect(usePlayer.getState().index).toBe(1);
  });

  it('never drops the current song, even if it also appears later', () => {
    setLibrary(['a', 'h', 'b']);
    usePlayer.setState({
      currentId: 'h',
      index: 0,
      context: ['a', 'b', 'h'],
      original: ['a', 'h', 'b'],
      contextInfo: ALL,
    });
    addToPlaylist(playlist('p', ['h'], true));
    expect(usePlayer.getState().context).toEqual(['a', 'b', 'h']);
    expect(usePlayer.getState().original).toEqual(['a', 'h', 'b']);
  });

  it('leaves a list that is not live alone', () => {
    setLibrary(['a', 'h']);
    usePlayer.setState({ index: 0, context: ['a', 'h'], original: ['a', 'h'] });
    addToPlaylist(playlist('p', ['h'], true));
    expect(usePlayer.getState().context).toEqual(['a', 'h']);
  });
});

describe('live library list and songs taken out of "up next"', () => {
  it('startup (order [] -> loaded) does not touch the restored list or queue', () => {
    usePlayer.setState({
      context: ['a', 'c'],
      original: ['a', 'c'],
      queue: ['q'],
      index: 0,
      contextInfo: ALL,
    });
    const before = usePlayer.getState();
    setLibrary(['a', 'b', 'c', 'q']);
    const after = usePlayer.getState();
    expect(after.context).toBe(before.context);
    expect(after.original).toBe(before.original);
    expect(after.queue).toBe(before.queue);
  });

  it('a later addition brings only the new song, not the removed ones', () => {
    setLibrary(['a', 'b', 'c']);
    usePlayer.setState({ context: ['a', 'c'], original: ['a', 'c'], index: 0, contextInfo: ALL });
    usePlayer.setState({ contextShuffled: false });
    setLibrary(['n', 'a', 'b', 'c']);
    expect(usePlayer.getState().context).toEqual(['a', 'c', 'n']);
  });
});

describe('library shuffle round', () => {
  it('ends without the songs that are only in hidden playlists', async () => {
    setLibrary(['a', 'b', 'h'], [playlist('p', ['h'], true)]);
    await play(['a', 'b'], true);
    usePlayer.getState().next();
    await flush();
    expect(usePlayer.getState().shuffleCycles.library!.played).toEqual([]);
  });
});

describe('saved suggestions', () => {
  const copy = (id: string, ref: string) =>
    ({ id, kind: 'song', source: 'youtube', sourceRef: ref, locations: {} }) as never;

  it('does not add again the song that plays as a suggestion', () => {
    setLibrary(['a']);
    usePlayer.setState({
      currentId: 'sg-v',
      index: 0,
      context: ['sg-v', 'a'],
      original: ['a'],
      contextInfo: ALL,
    });
    useLibrary.setState({
      tracks: { ...useLibrary.getState().tracks, s1: copy('s1', 'v') },
      order: ['s1', 'a'],
    });
    expect(usePlayer.getState().context).toEqual(['sg-v', 'a']);
  });

  it('forgets a suggestion whose saved copy is deleted and has no temporary one', () => {
    useLibrary.setState({
      tracks: { ...tracksOf(['a']), s1: copy('s1', 'v') },
      order: ['a', 's1'],
    });
    usePlayer.setState({ currentId: 'a', index: 0, context: ['a', 'sg-v'], original: [] });
    setLibrary(['a']);
    expect(usePlayer.getState().context).toEqual(['a']);
  });
});
