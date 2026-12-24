import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OfflineEntry } from '../src/offline/planner';

const lib = vi.hoisted(() => ({
  state: {
    loaded: true,
    order: [] as string[],
    tracks: {} as Record<string, unknown>,
    playlists: [],
  },
}));
const audio = vi.hoisted(() => ({
  downloadAudio: vi.fn(async () => 10),
  storeAudio: vi.fn(async () => 10),
  deleteAudio: vi.fn(async () => {}),
  clearAllAudio: vi.fn(async () => {}),
  listCachedAudio: vi.fn(async () => new Set<string>()),
}));

vi.mock('../src/offline/db', () => ({
  getDb: async () => ({
    put: async () => {},
    delete: async () => {},
    getAll: async () => [],
    getAllKeys: async () => [],
  }),
}));
vi.mock('../src/stores/library', () => ({ useLibrary: { getState: () => lib.state } }));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/offline/audioCache', () => audio);
vi.mock('../src/storage/drive/home', () => ({ driveAudio: vi.fn() }));

import { rotationCandidates, useOffline } from '../src/stores/offline';

const track = (id: string, locations: object = { cloudflare: id }) => ({
  id,
  durationMs: 60_000,
  hasCover: false,
  likedAt: null,
  locations,
});

const entry = (trackId: string, mode: OfflineEntry['mode']): OfflineEntry => ({
  trackId,
  mode,
  durationMs: 60_000,
  sizeBytes: 1,
  downloadedAt: 1,
  listenedAt: null,
});

const entries = (...list: OfflineEntry[]) =>
  useOffline.setState({ entries: Object.fromEntries(list.map((e) => [e.trackId, e])) });
const modes = () =>
  Object.fromEntries(Object.values(useOffline.getState().entries).map((e) => [e.trackId, e.mode]));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('navigator', { onLine: true });
  lib.state.order = ['a', 'b', 'c'];
  lib.state.tracks = { a: track('a'), b: track('b'), c: track('c') };
  useOffline.setState({ entries: {}, downloading: {}, ready: true, running: false });
});

describe('downloadForMix', () => {
  it('saves a cloud song in mix mode', async () => {
    expect(await useOffline.getState().downloadForMix('a')).toBe(true);
    expect(modes()).toEqual({ a: 'mix' });
  });

  it('does not download what is already on the phone', async () => {
    entries(entry('a', 'pinned'));
    lib.state.tracks.b = track('b', { device: true });
    expect(await useOffline.getState().downloadForMix('a')).toBe(true);
    expect(await useOffline.getState().downloadForMix('b')).toBe(true);
    expect(audio.downloadAudio).not.toHaveBeenCalled();
    expect(modes()).toEqual({ a: 'pinned' });
  });

  it('says no, without rejecting, when it cannot be saved', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    audio.downloadAudio.mockRejectedValueOnce(new Error('boom'));
    expect(await useOffline.getState().downloadForMix('a')).toBe(false);
    expect(warn).toHaveBeenCalled();
    expect(await useOffline.getState().downloadForMix('unknown')).toBe(false);
    warn.mockRestore();
  });
});

describe('mix songs', () => {
  it('moves songs between auto and mix, never the pinned ones', async () => {
    entries(entry('a', 'auto'), entry('b', 'mix'), entry('c', 'pinned'));
    await useOffline.getState().syncMixSongs(new Set(['a', 'c']));
    expect(modes()).toEqual({ a: 'mix', b: 'auto', c: 'pinned' });
  });

  it('keeps them when the automatic downloads are removed', async () => {
    entries(entry('a', 'auto'), entry('b', 'mix'));
    await useOffline.getState().clearAuto();
    expect(modes()).toEqual({ b: 'mix' });
    expect(audio.clearAllAudio).not.toHaveBeenCalled();
  });

  it('become pinned when the user downloads them by hand', async () => {
    entries(entry('a', 'mix'));
    await useOffline.getState().pin(['a']);
    expect(modes()).toEqual({ a: 'pinned' });
    expect(audio.downloadAudio).not.toHaveBeenCalled();
  });

  it('stay on the phone if their playlist gets hidden', () => {
    const hidden = { id: 'h', trackIds: ['a'], hiddenFromLibrary: true };
    const state = { ...lib.state, playlists: [hidden] };
    const ids = rotationCandidates(state as never, { a: entry('a', 'mix') }).map((t) => t.id);
    expect(ids).toContain('a');
  });
});

describe('a song asked for twice at once', () => {
  /** Downloads that end when the test says so. */
  function hold() {
    const ends: (() => void)[] = [];
    audio.downloadAudio.mockImplementation(
      () => new Promise<number>((resolve) => ends.push(() => resolve(10))),
    );
    return () => ends.splice(0).forEach((end) => end());
  }
  const started = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('ends pinned, downloaded once, when the user pins it while a mix saves it', async () => {
    const finish = hold();
    const mix = useOffline.getState().downloadForMix('a');
    const pinned = useOffline.getState().pin(['a']);
    await started();
    finish();
    await expect(mix).resolves.toBe(true);
    await pinned;
    expect(audio.downloadAudio).toHaveBeenCalledTimes(1);
    expect(modes()).toEqual({ a: 'pinned' });
  });

  it('stays pinned when the mix asks after the user', async () => {
    const finish = hold();
    const pinned = useOffline.getState().pin(['a']);
    await started();
    const mix = useOffline.getState().downloadForMix('a');
    finish();
    await Promise.all([pinned, mix]);
    expect(audio.downloadAudio).toHaveBeenCalledTimes(1);
    expect(modes()).toEqual({ a: 'pinned' });
  });

  it('stays pinned if it is adopted meanwhile', async () => {
    const finish = hold();
    const mix = useOffline.getState().downloadForMix('a');
    await useOffline.getState().adopt('a', new Blob(['x']), 60_000);
    finish();
    await mix;
    expect(modes()).toEqual({ a: 'pinned' });
  });
});

describe('cancelMixDownloads', () => {
  /** A download that only ends if it is aborted. */
  function hang() {
    const signals: AbortSignal[] = [];
    audio.downloadAudio.mockImplementation((...args: unknown[]) => {
      const signal = args[3] as AbortSignal;
      signals.push(signal);
      return new Promise<number>((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')));
        setTimeout(() => resolve(10), 5);
      });
    });
    return signals;
  }

  it('stops the song a mix is saving', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    hang();
    const mix = useOffline.getState().downloadForMix('a');
    useOffline.getState().cancelMixDownloads();
    await expect(mix).resolves.toBe(false);
    expect(modes()).toEqual({});
  });

  it('leaves what the user also asked for', async () => {
    const signals = hang();
    const mix = useOffline.getState().downloadForMix('a');
    const pinned = useOffline.getState().pin(['a']);
    await new Promise((resolve) => setTimeout(resolve, 0));
    useOffline.getState().cancelMixDownloads();
    await Promise.all([mix, pinned]);
    expect(signals[0]!.aborted).toBe(false);
    expect(modes()).toEqual({ a: 'pinned' });
  });
});
