import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { knownSongs } from '../src/similar/dedupe';

interface Song {
  locations: { device?: boolean };
}

const h = vi.hoisted(() => ({
  home: 'device',
  online: true,
  wifi: undefined as boolean | undefined,
  enabled: true,
  readFails: false,
  kv: new Map<string, unknown>(),
  library: {} as Record<string, unknown>,
  similar: {} as Record<string, unknown>,
  songs: {} as Record<string, unknown>,
  provider: (() => new Set<string>()) as () => ReadonlySet<string>,
}));

const youtubeCandidates = vi.fn();
const toast = vi.fn();
const enqueue = vi.fn();
const createPlaylist = vi.fn();
const playTracks = vi.fn();
const preload = vi.fn(async (_id: string) => 'ready' as const);
const retryFailed = vi.fn();
const cleanup = vi.fn(async () => undefined);

vi.mock('../src/native/platform', () => ({ isNative: true }));
vi.mock('../src/offline/db', () => ({
  kvGet: async (k: string) => {
    if (h.readFails) throw new Error('broken database');
    return h.kv.get(k);
  },
  kvSet: async (k: string, v: unknown) => void h.kv.set(k, v),
}));
vi.mock('../src/lib/power', () => ({
  isOnWifi: () => h.wifi,
  mayRotateOfflineNow: async () => true,
}));
vi.mock('../src/lib/trackLookup', () => ({
  findTrack: (id: string) => (h.library.tracks as Record<string, unknown>)[id] ?? h.songs[id],
}));
vi.mock('../src/similar/youtube', () => ({ youtubeCandidates }));
vi.mock('../src/similar/protect', () => ({
  setProtectedSuggestions: (provider: () => ReadonlySet<string>) => {
    h.provider = provider;
  },
}));
vi.mock('../src/stores/connectivity', () => ({ canUseNetwork: () => h.online }));
vi.mock('../src/stores/downloads', () => ({
  useDownloads: { getState: () => ({ jobs: [], enqueue }) },
}));
vi.mock('../src/stores/library', () => ({ useLibrary: { getState: () => h.library } }));
vi.mock('../src/stores/libraryCache', () => ({ homeKind: () => h.home }));
vi.mock('../src/stores/player', () => ({
  usePlayer: { getState: () => ({ isPlaying: false, playTracks }) },
}));
vi.mock('../src/stores/prefs', () => ({
  usePrefs: {
    getState: () => ({
      mixesEnabled: h.enabled,
      set: (p: { mixesEnabled: boolean }) => {
        h.enabled = p.mixesEnabled;
      },
    }),
  },
}));
vi.mock('../src/stores/similar', () => ({ useSimilar: { getState: () => h.similar } }));
vi.mock('../src/stores/taste', () => ({ loadAffinity: async () => null }));
vi.mock('../src/stores/ui', () => ({
  toast,
  useUi: { getState: () => ({ toasts: [], dismissToast: vi.fn() }) },
}));

const DAY = 86_400_000;
const WEDNESDAY = new Date(2026, 11, 23, 12).getTime();

let useMixes: typeof import('../src/stores/mixes').useMixes;
let t: typeof import('../src/i18n').t;
let batch = 0;

/** A new set of 30 videos on every call, like songs never heard before. */
function freshVideos() {
  batch++;
  return Array.from({ length: 30 }, (_, i) => {
    const id = `b${batch}-${i}`;
    return { id, title: `t-${id}`, author: `au-${id}`, thumbnail: 'x', relation: 30 - i };
  });
}

function setLibrary(n: number, prefix = 'o') {
  const ids = Array.from({ length: n }, (_, i) => `${prefix}${i}`);
  h.library = {
    tracks: Object.fromEntries(
      ids.map((id) => [id, { id, title: id, artist: id, createdAt: 0, likedAt: null }]),
    ),
    order: ids,
    playlists: [],
    loaded: true,
    loading: false,
    error: null,
    createPlaylist,
  };
}

function setSimilar() {
  const songs: Record<string, unknown> = {};
  h.songs = songs;
  h.similar = {
    ready: true,
    tracks: songs,
    known: () => knownSongs([]),
    adopt: (videos: ReturnType<typeof freshVideos>) =>
      videos.map((v) => {
        const id = `sg-${v.id}`;
        songs[id] = {
          id,
          title: v.title,
          artist: v.author,
          createdAt: 0,
          likedAt: null,
          locations: {},
          suggestion: { videoId: v.id, thumbnail: v.thumbnail },
        };
        return id;
      }),
    preload,
    retryFailed,
    cleanup,
  };
}

const mixes = () => useMixes.getState().mixes;
const status = () => useMixes.getState().status;
const refresh = () => useMixes.getState().refresh();

async function start() {
  await useMixes.getState().load();
  await refresh();
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(WEDNESDAY);
  Object.assign(h, { home: 'device', online: true, enabled: true, readFails: false });
  h.wifi = undefined;
  h.kv.clear();
  vi.clearAllMocks();
  batch = 0;
  youtubeCandidates.mockImplementation(async () => freshVideos());
  createPlaylist.mockImplementation(async (name: string) => ({ id: 'pl1', name }));
  enqueue.mockResolvedValue(15);
  setLibrary(12);
  setSimilar();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.resetModules();
  ({ useMixes } = await import('../src/stores/mixes'));
  ({ t } = await import('../src/i18n'));
});

afterEach(() => vi.useRealTimers());

describe('loading', () => {
  it('never rejects: a failed read starts empty and keeps what is saved', async () => {
    h.kv.set('mixes-v1', 'unreadable');
    h.readFails = true;
    await expect(useMixes.getState().load()).resolves.toBeUndefined();
    expect(mixes()).toEqual({});
    expect(h.kv.get('mixes-v1')).toBe('unreadable');
  });

  it('keeps the saved mixes after a restart', async () => {
    await start();
    const saved = mixes();
    await useMixes.getState().load();
    expect(mixes()).toEqual(saved);
  });
});

describe('building', () => {
  it('builds both mixes, saves them and protects the new songs', async () => {
    await start();
    expect(mixes().daily?.newIds).toHaveLength(5);
    expect(mixes().daily?.ids).toHaveLength(17);
    expect(mixes().weekly?.ids).toHaveLength(15);
    expect(h.provider().size).toBe(20);
    expect(h.kv.get('mixes-v1')).toEqual({ home: 'device', mixes: mixes() });
  });

  it('keeps them the same day and changes the daily one the next day', async () => {
    await start();
    const { daily, weekly } = mixes();
    await refresh();
    expect(mixes().daily).toBe(daily);
    expect(youtubeCandidates).toHaveBeenCalledTimes(2);
    vi.setSystemTime(WEDNESDAY + DAY);
    await refresh();
    expect(mixes().daily?.key).toBe('2026-12-24');
    expect(mixes().weekly).toBe(weekly);
    for (const id of daily!.newIds) expect(h.provider().has(id)).toBe(false);
    expect(cleanup).toHaveBeenCalled();
  });

  it('offline: own songs only, completed later without changing them', async () => {
    h.online = false;
    await start();
    const own = mixes().daily!.ids;
    expect(mixes().daily).toMatchObject({ pendingNew: true, newIds: [] });
    expect(status().weekly).toBe('needsNetwork');
    h.online = true;
    await refresh();
    expect(mixes().daily?.pendingNew).toBe(false);
    expect(mixes().daily?.ids.filter((id) => !id.startsWith('sg-'))).toEqual(own);
    expect(mixes().weekly).toBeDefined();
  });

  it('after a YouTube failure keeps the old weekly and waits 30 minutes', async () => {
    await start();
    const { weekly } = mixes();
    youtubeCandidates.mockResolvedValue(null);
    vi.setSystemTime(WEDNESDAY + 7 * DAY);
    await refresh();
    expect(mixes().weekly).toBe(weekly);
    expect(status().weekly).toBe('failed');
    expect(mixes().daily?.pendingNew).toBe(true);
    const calls = youtubeCandidates.mock.calls.length;
    await refresh();
    expect(youtubeCandidates).toHaveBeenCalledTimes(calls);
    youtubeCandidates.mockImplementation(async () => freshVideos());
    vi.setSystemTime(WEDNESDAY + 7 * DAY + 31 * 60_000);
    await refresh();
    expect(mixes().weekly?.key).toBe('2026-12-28');
    expect(mixes().daily?.pendingNew).toBe(false);
  });

  it('has no mixes with fewer than 5 songs', async () => {
    setLibrary(4);
    await start();
    expect(mixes()).toEqual({});
    expect(status()).toEqual({ daily: 'small', weekly: 'small' });
  });

  it('never keeps the mixes of another home', async () => {
    await start();
    h.home = 'drive';
    setLibrary(8, 'd');
    await refresh();
    expect(youtubeCandidates).toHaveBeenCalledTimes(2);
    await useMixes.getState().load();
    expect(mixes()).toEqual({});
    await refresh();
    expect(mixes().daily!.ids.some((id) => id.startsWith('o'))).toBe(false);
  });

  it('does nothing while the library is loading or failed', async () => {
    await useMixes.getState().load();
    h.library.loading = true;
    await refresh();
    Object.assign(h.library, { loading: false, error: 'boom' });
    await refresh();
    expect(mixes()).toEqual({});
    expect(youtubeCandidates).not.toHaveBeenCalled();
  });

  it('turning off during a build does not bring the mixes back', async () => {
    let answer!: (value: unknown) => void;
    youtubeCandidates.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    await useMixes.getState().load();
    const building = refresh();
    await vi.waitFor(() => expect(youtubeCandidates).toHaveBeenCalled());
    await useMixes.getState().setEnabled(false);
    answer(freshVideos());
    await building;
    expect(h.enabled).toBe(false);
    expect(mixes()).toEqual({});
    expect(h.songs).toEqual({});
    expect(status()).toEqual({ daily: 'idle', weekly: 'idle' });
    expect(h.kv.get('mixes-v1')).toEqual({ home: 'device', mixes: {} });
    expect(cleanup).toHaveBeenCalled();
  });
});

describe('downloading ahead', () => {
  it.each([false, undefined])('downloads nothing when wifi is %s', async (wifi) => {
    h.wifi = wifi;
    await start();
    await Promise.resolve();
    expect(preload).not.toHaveBeenCalled();
  });

  it('on wifi starts with the songs of today', async () => {
    h.wifi = true;
    preload.mockImplementation(async (id) => {
      (h.songs[id] as Song).locations.device = true;
      return 'ready';
    });
    await start();
    await vi.waitFor(() => expect(preload).toHaveBeenCalledTimes(20));
    expect(preload.mock.calls[0]![0]).toBe(mixes().daily!.newIds[0]);
  });
});

describe('playing and saving', () => {
  it('plays the songs that still exist, from the chosen one', async () => {
    await start();
    const { daily } = mixes();
    delete (h.library.tracks as Record<string, unknown>)['o0'];
    useMixes.getState().play('daily', daily!.newIds[0]);
    expect(retryFailed).toHaveBeenCalledWith(daily!.newIds);
    const context = {
      label: t('mixes.daily'),
      path: '/mix/daily',
      cycleKey: 'mix:daily:2026-12-23',
    };
    const ids = daily!.ids.filter((id) => id !== 'o0');
    expect(playTracks).toHaveBeenCalledWith(ids, daily!.newIds[0], { context });
  });

  it('saves the weekly mix as a playlist and queues its 15 songs', async () => {
    await start();
    expect(await useMixes.getState().saveAsPlaylist('weekly')).toBe(true);
    expect(createPlaylist).toHaveBeenCalledWith(expect.stringContaining(t('mixes.weekly')), []);
    const [items, opts] = enqueue.mock.calls[0]!;
    expect(items).toHaveLength(15);
    expect(opts).toEqual({ playlistId: 'pl1', quiet: true });
    expect(toast).toHaveBeenCalledWith(t('mixes.saved'));
  });

  it('queues nothing when the playlist cannot be created', async () => {
    await start();
    createPlaylist.mockResolvedValue(null);
    expect(await useMixes.getState().saveAsPlaylist('daily')).toBe(false);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('tells the user when queueing fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await start();
    enqueue.mockRejectedValue(new Error('no'));
    expect(await useMixes.getState().saveAsPlaylist('daily')).toBe(false);
    expect(toast).toHaveBeenCalledWith(t('toast.error'), 'error');
  });
});
