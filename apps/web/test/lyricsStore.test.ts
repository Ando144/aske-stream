import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchLyrics = vi.fn();
const readLyrics = vi.fn();
const writeLyrics = vi.fn();
const canUseNetwork = vi.fn();
const prefsState = { lyricsEnabled: true };
const libraryState = { tracks: {} as Record<string, unknown> };

vi.mock('../src/lyrics/lrclib', () => ({
  fetchLyrics: (...a: unknown[]) => fetchLyrics(...a),
  LyricsNetworkError: class LyricsNetworkError extends Error {},
}));
vi.mock('../src/lyrics/cache', () => ({
  LYRICS_MATCHER_VERSION: 2,
  readLyrics: (...a: unknown[]) => readLyrics(...a),
  writeLyrics: (...a: unknown[]) => writeLyrics(...a),
  isCacheFresh: (e: { result: unknown; fetchedAt: number }, now: number) =>
    e.result !== null || now - e.fetchedAt < 1000,
}));
vi.mock('../src/stores/connectivity', () => ({ canUseNetwork: () => canUseNetwork() }));
vi.mock('../src/stores/prefs', () => ({ usePrefs: { getState: () => prefsState } }));
vi.mock('../src/stores/library', () => ({
  useLibrary: { getState: () => libraryState },
}));

import { LyricsNetworkError } from '../src/lyrics/lrclib';
import { useLyrics } from '../src/stores/lyrics';

const track = (kind = 'music') => ({
  id: 't1',
  title: 'Song',
  artist: 'Art',
  album: 'Alb',
  durationMs: 200000,
  kind,
});
const result = { synced: [{ timeMs: 0, text: 'hi' }], plain: null, instrumental: false };

beforeEach(() => {
  vi.clearAllMocks();
  useLyrics.getState().reset();
  prefsState.lyricsEnabled = true;
  libraryState.tracks = { t1: track(), t2: { ...track(), id: 't2' }, p: track('podcast') };
  canUseNetwork.mockReturnValue(true);
  readLyrics.mockResolvedValue(undefined);
  fetchLyrics.mockResolvedValue(result);
});

describe('lyrics store', () => {
  it('uses a fresh cache without calling the network', async () => {
    readLyrics.mockResolvedValue({ trackId: 't1', fetchedAt: Date.now(), result });
    await useLyrics.getState().load('t1');
    expect(fetchLyrics).not.toHaveBeenCalled();
    expect(useLyrics.getState().status).toBe('synced');
  });

  it('searches again when a cached miss has expired', async () => {
    readLyrics.mockResolvedValue({ trackId: 't1', fetchedAt: Date.now() - 5000, result: null });
    await useLyrics.getState().load('t1');
    expect(fetchLyrics).toHaveBeenCalledOnce();
    expect(writeLyrics).toHaveBeenCalledOnce();
    expect(useLyrics.getState().status).toBe('synced');
  });

  it('shows none for a fresh cached miss', async () => {
    readLyrics.mockResolvedValue({ trackId: 't1', fetchedAt: Date.now(), result: null });
    await useLyrics.getState().load('t1');
    expect(useLyrics.getState().status).toBe('none');
    expect(fetchLyrics).not.toHaveBeenCalled();
  });

  it('is offline without cache and network', async () => {
    canUseNetwork.mockReturnValue(false);
    await useLyrics.getState().load('t1');
    expect(useLyrics.getState().status).toBe('offline');
    expect(fetchLyrics).not.toHaveBeenCalled();
  });

  it('reports error and does not cache on network failure', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchLyrics.mockRejectedValue(new LyricsNetworkError('boom'));
    await useLyrics.getState().load('t1');
    expect(useLyrics.getState().status).toBe('error');
    expect(writeLyrics).not.toHaveBeenCalled();
  });

  it('stays idle for podcasts and when disabled', async () => {
    await useLyrics.getState().load('p');
    expect(useLyrics.getState().status).toBe('idle');
    prefsState.lyricsEnabled = false;
    await useLyrics.getState().load('t1');
    expect(useLyrics.getState().status).toBe('idle');
    expect(fetchLyrics).not.toHaveBeenCalled();
  });

  it('ignores the response of a previous song', async () => {
    let resolveFirst: (v: unknown) => void = () => {};
    fetchLyrics.mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)));
    const first = useLyrics.getState().load('t1');
    await vi.waitFor(() => expect(fetchLyrics).toHaveBeenCalled());
    fetchLyrics.mockResolvedValueOnce({ synced: null, plain: 'second', instrumental: false });
    await useLyrics.getState().load('t2');
    resolveFirst(result);
    await first;
    expect(useLyrics.getState().trackId).toBe('t2');
    expect(useLyrics.getState().status).toBe('plain');
    expect(writeLyrics).toHaveBeenCalledTimes(1);
  });
});
