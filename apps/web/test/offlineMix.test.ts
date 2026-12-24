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
