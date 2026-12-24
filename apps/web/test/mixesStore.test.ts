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
  offline: {} as Record<string, unknown>,
  entries: {} as Record<string, { mode: string }>,
  playing: [] as string[],
  mobileData: false,
  free: 2 ** 34,
  provider: (() => new Set<string>()) as () => ReadonlySet<string>,
}));

const youtubeCandidates = vi.fn();
const toast = vi.fn();
const enqueue = vi.fn();
const createPlaylist = vi.fn();
const playTracks = vi.fn();
const preload = vi.fn<(id: string) => Promise<'ready' | 'failed'>>();
const downloadForMix = vi.fn<(id: string) => Promise<boolean>>();
const syncMixSongs = vi.fn(async (_keep: ReadonlySet<string>) => undefined);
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
vi.mock('../src/lib/power', async (original) => ({
  ...(await original<typeof import('../src/lib/power')>()),
  isOnWifi: () => h.wifi,
  mayDownloadMixNow: async () => true,
}));
vi.mock('../src/native/askeNative', () => ({
  AskeNative: { storageInfo: async () => ({ freeBytes: h.free, totalBytes: 2 ** 36 }) },
}));
vi.mock('../src/stores/offline', () => ({ useOffline: { getState: () => h.offline } }));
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
  usePlayer: { getState: () => ({ isPlaying: false, original: h.playing, playTracks }) },
}));
vi.mock('../src/stores/prefs', () => ({
  usePrefs: {
    getState: () => ({
      mixesEnabled: h.enabled,
      mixesOnMobileData: h.mobileData,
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
      ids.map((id) => [
        id,
        { id, title: id, artist: id, createdAt: 0, likedAt: null, locations: { device: true } },
      ]),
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
const next = () => useMixes.getState().next;
const status = () => useMixes.getState().status;
const refresh = () => useMixes.getState().refresh();
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Waits for the downloads and whatever they set off. */
async function settle() {
  for (let i = 0; i < 100; i++) await tick();
}

async function run() {
  await refresh();
  await settle();
}

async function start() {
  await useMixes.getState().load();
  await run();
}

/** The library moves to the cloud: its songs have no audio on the phone. */
function inTheCloud() {
  const tracks = h.library.tracks as Record<string, { locations: object }>;
  for (const track of Object.values(tracks)) track.locations = { cloudflare: 'x' };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(WEDNESDAY);
  Object.assign(h, { home: 'device', online: true, enabled: true, readFails: false });
  Object.assign(h, { wifi: true, mobileData: false, free: 2 ** 34, entries: {}, playing: [] });
  h.kv.clear();
  vi.clearAllMocks();
  batch = 0;
  youtubeCandidates.mockImplementation(async () => freshVideos());
  createPlaylist.mockImplementation(async (name: string) => ({ id: 'pl1', name }));
  enqueue.mockResolvedValue(15);
  setLibrary(12);
  setSimilar();
  preload.mockImplementation(async (id) => {
    (h.songs[id] as Song).locations.device = true;
    return 'ready';
  });
  downloadForMix.mockImplementation(async (id) => {
    h.entries[id] = { mode: 'mix' };
    return true;
  });
  h.offline = { ready: true, entries: h.entries, downloadForMix, syncMixSongs };
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.resetModules();
  ({ useMixes } = await import('../src/stores/mixes'));
  ({ t } = await import('../src/i18n'));
});

afterEach(() => vi.useRealTimers());

describe('loading', () => {
  it('never rejects: a failed read starts empty and keeps what is saved', async () => {
    h.kv.set('mixes-v2', 'unreadable');
    h.readFails = true;
    await expect(useMixes.getState().load()).resolves.toBeUndefined();
    expect(mixes()).toEqual({});
    expect(h.kv.get('mixes-v2')).toBe('unreadable');
  });

  it('keeps the saved mixes after a restart', async () => {
    await start();
    const saved = { mixes: mixes(), next: next() };
    await useMixes.getState().load();
    expect({ mixes: mixes(), next: next() }).toEqual(saved);
    expect(h.provider().size).toBe(39);
  });
});

describe('building', () => {
  it('shows both mixes once complete and prepares the one of tomorrow', async () => {
    await start();
    expect(mixes().daily?.key).toBe('2026-12-23');
    expect(mixes().daily?.newIds).toHaveLength(12);
    expect(mixes().daily?.ids).toHaveLength(24);
    expect(mixes().weekly?.ids).toHaveLength(15);
    expect(next().daily?.key).toBe('2026-12-24');
    expect(next().weekly).toBeUndefined();
    expect(h.provider().size).toBe(39);
    expect(h.kv.get('mixes-v2')).toEqual({
      home: 'device',
      mixes: mixes(),
      next: next(),
      doubts: {},
    });
  });

  it('never shows a mix with a song without audio, and counts the progress', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    preload.mockImplementation(async (id) => {
      await held;
      (h.songs[id] as Song).locations.device = true;
      return 'ready';
    });
    await start();
    expect(mixes()).toEqual({});
    expect(status()).toEqual({ daily: 'downloading', weekly: 'downloading' });
    expect(useMixes.getState().progress.daily).toEqual({ done: 12, total: 24 });
    release();
    await settle();
    expect(mixes().daily?.ids).toHaveLength(24);
    expect(mixes().weekly?.ids).toHaveLength(15);
  });

  it('asks nothing twice when called twice in a row', async () => {
    await useMixes.getState().load();
    await Promise.all([refresh(), refresh()]);
    await settle();
    // Today's, tomorrow's and the weekly one.
    expect(youtubeCandidates).toHaveBeenCalledTimes(3);
  });

  it('shows at once, without internet, the mix prepared yesterday', async () => {
    await start();
    const tomorrow = next().daily!.ids;
    const yesterday = mixes().daily!.newIds;
    h.online = false;
    vi.setSystemTime(WEDNESDAY + DAY);
    await run();
    expect(mixes().daily).toMatchObject({ key: '2026-12-24', ids: tomorrow });
    expect(next().daily).toBeUndefined();
    expect(status().daily).toBe('needsNetwork');
    for (const id of yesterday) expect(h.provider().has(id)).toBe(false);
    expect(cleanup).toHaveBeenCalled();
  });

  it('keeps the whole mix of yesterday when nothing was prepared', async () => {
    youtubeCandidates.mockImplementationOnce(async () => freshVideos());
    youtubeCandidates.mockImplementationOnce(async () => freshVideos());
    youtubeCandidates.mockResolvedValue(null);
    await start();
    const { daily } = mixes();
    expect(daily).toBeDefined();
    h.online = false;
    vi.setSystemTime(WEDNESDAY + DAY);
    await run();
    expect(mixes().daily).toBe(daily);
  });

  it('after three days shows the one that was ready as of today, and prepares tomorrow', async () => {
    await start();
    const ready = next().daily!.ids;
    vi.setSystemTime(WEDNESDAY + 3 * DAY);
    await run();
    expect(mixes().daily).toMatchObject({ key: '2026-12-26', ids: ready });
    expect(next().daily?.key).toBe('2026-12-27');
    // Saturday: next week's news too.
    expect(next().weekly?.key).toBe('2026-12-28');
  });

  it('after a YouTube failure waits 30 minutes', async () => {
    youtubeCandidates.mockResolvedValue(null);
    await start();
    expect(status().weekly).toBe('failed');
    expect(youtubeCandidates).toHaveBeenCalledTimes(1);
    await run();
    expect(youtubeCandidates).toHaveBeenCalledTimes(1);
    youtubeCandidates.mockImplementation(async () => freshVideos());
    vi.setSystemTime(WEDNESDAY + 31 * 60_000);
    await run();
    expect(mixes().daily).toBeDefined();
    expect(mixes().weekly).toBeDefined();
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
    await run();
    expect(youtubeCandidates).toHaveBeenCalledTimes(3);
    await useMixes.getState().load();
    expect(mixes()).toEqual({});
    expect(next()).toEqual({});
    await run();
    expect(mixes().daily!.ids.some((id) => id.startsWith('o'))).toBe(false);
  });

  it('does nothing while the library is loading or failed, or offline songs unread', async () => {
    await useMixes.getState().load();
    h.library.loading = true;
    await refresh();
    Object.assign(h.library, { loading: false, error: 'boom' });
    await refresh();
    h.library.error = null;
    h.offline.ready = false;
    await refresh();
    expect(youtubeCandidates).not.toHaveBeenCalled();
    expect(syncMixSongs).not.toHaveBeenCalled();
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
    expect(next()).toEqual({});
    expect(h.songs).toEqual({});
    expect(status()).toEqual({ daily: 'idle', weekly: 'idle' });
    expect(h.kv.get('mixes-v2')).toEqual({ home: 'device', mixes: {}, next: {}, doubts: {} });
    expect(cleanup).toHaveBeenCalled();
  });
});

describe('downloading ahead', () => {
  it('the first time downloads today, then this week’s news, then tomorrow', async () => {
    await start();
    const order = preload.mock.calls.map(([id]) => id);
    const expected = [mixes().daily!, mixes().weekly!, next().daily!].flatMap((mix) => mix.newIds);
    expect(order).toEqual(expected);
  });

  it.each([false, undefined])('waits for wifi when it is %s, unless allowed', async (wifi) => {
    h.wifi = wifi;
    await start();
    expect(preload).not.toHaveBeenCalled();
    expect(status().daily).toBe('needsWifi');
    h.mobileData = true;
    await run();
    expect(mixes().daily).toBeDefined();
  });

  it('downloads nothing with less than 500 MB free', async () => {
    h.free = 400 * 1024 * 1024;
    await start();
    expect(preload).not.toHaveBeenCalled();
    expect(status().daily).toBe('noSpace');
    h.free = 2 ** 34;
    await run();
    expect(mixes().daily).toBeDefined();
  });

  it('waits for the own songs that are in the cloud, and holds them', async () => {
    inTheCloud();
    downloadForMix.mockResolvedValue(false);
    await start();
    expect(mixes().daily).toBeUndefined();
    expect(mixes().weekly).toBeDefined();
    downloadForMix.mockImplementation(async (id) => {
      h.entries[id] = { mode: 'mix' };
      return true;
    });
    vi.setSystemTime(WEDNESDAY + 31 * 60_000);
    await run();
    expect(mixes().daily?.ids).toHaveLength(24);
    expect(syncMixSongs.mock.calls.at(-1)![0].has('o0')).toBe(true);
  });

  it('drops a song that fails twice and shows the rest', async () => {
    let bad = '';
    preload.mockImplementation(async (id) => {
      bad ||= id;
      if (id === bad) return 'failed';
      (h.songs[id] as Song).locations.device = true;
      return 'ready';
    });
    await start();
    expect(mixes().daily).toBeUndefined();
    expect(next().daily?.fails).toEqual({ [bad]: 1 });
    // Alone and with nothing arriving, it could be YouTube: it counts an hour later.
    vi.setSystemTime(WEDNESDAY + 11 * 60_000);
    await run();
    expect(next().daily?.fails).toEqual({ [bad]: 1 });
    vi.setSystemTime(WEDNESDAY + 71 * 60_000);
    await run();
    expect(mixes().daily?.ids).toHaveLength(23);
    expect(mixes().daily?.ids).not.toContain(bad);
  });

  it('takes a deleted song out and goes on', async () => {
    await start();
    delete (h.library.tracks as Record<string, unknown>)['o0'];
    await run();
    expect(mixes().daily?.ids).not.toContain('o0');
    expect(next().daily?.ids).not.toContain('o0');
  });

  it('holds the mix songs of the list that is playing', async () => {
    h.entries['gone'] = { mode: 'mix' };
    h.entries['other'] = { mode: 'auto' };
    h.playing = ['gone', 'other'];
    await start();
    await useMixes.getState().setEnabled(false);
    expect([...syncMixSongs.mock.calls.at(-1)![0]]).toEqual(['gone']);
  });
});

describe('a song in doubt across restarts', () => {
  const MIN = 60_000;
  const doubts = () => (h.kv.get('mixes-v2') as { doubts?: Record<string, number> }).doubts;

  /** The app closed and opened again: new store and new preloader, same saved data. */
  async function reopen(minute: number) {
    vi.setSystemTime(WEDNESDAY + minute * MIN);
    vi.resetModules();
    ({ useMixes } = await import('../src/stores/mixes'));
    await start();
  }

  const arrive = (id: string) => {
    (h.songs[id] as Song).locations.device = true;
    return 'ready' as const;
  };

  it('ends with a complete mix when a song always fails', async () => {
    let bad = '';
    preload.mockImplementation(async (id) => {
      bad ||= id;
      return id === bad ? 'failed' : arrive(id);
    });
    await start();
    for (let minute = 20; minute <= 100 && !mixes().daily; minute += 20) await reopen(minute);
    expect(mixes().daily?.ids).toHaveLength(23);
    expect(mixes().daily?.ids).not.toContain(bad);
    expect(doubts()).toEqual({});
  });

  it('keeps every song through a YouTube cut shorter than an hour', async () => {
    let down = true;
    preload.mockImplementation(async (id) => (down ? 'failed' : arrive(id)));
    await start();
    const before = next().daily!.ids;
    expect(Object.keys(doubts()!).length).toBeGreaterThan(0);
    await reopen(20);
    await reopen(40);
    down = false;
    await reopen(59);
    expect(mixes().daily?.ids).toEqual(before);
  });

  it('loads data saved without doubts, and drops those of songs in no mix', async () => {
    preload.mockImplementation(async () => 'failed');
    await start();
    const { doubts: _doubts, ...old } = h.kv.get('mixes-v2') as Record<string, unknown>;
    h.kv.set('mixes-v2', old);
    await reopen(20);
    expect(next().daily?.ids).toHaveLength(24);
    h.kv.set('mixes-v2', { ...old, doubts: { gone: 1 } });
    await reopen(40);
    expect(Object.keys(doubts()!)).not.toContain('gone');
  });
});

describe('a visible mix that lost audio for good', () => {
  const MIN = 60_000;

  /** Both mixes shown; then `lost` of the daily one disappear and cannot be downloaded again. */
  async function loseAudio(count: number) {
    await start();
    const before = mixes().daily!.ids;
    const lost = before.filter((id) => id.startsWith('sg-')).slice(0, count);
    for (const id of lost) delete (h.songs[id] as Song).locations.device;
    preload.mockImplementation(async (id) => {
      if (lost.includes(id)) return 'failed';
      (h.songs[id] as Song).locations.device = true;
      return 'ready';
    });
    for (let minute = 0; minute <= 200; minute += 10) {
      vi.setSystemTime(WEDNESDAY + minute * MIN);
      await run();
    }
    return { before, lost };
  }

  it('drops the song, like in a mix being prepared', async () => {
    const { before, lost } = await loseAudio(1);
    expect(mixes().daily?.ids).toEqual(before.filter((id) => id !== lost[0]));
    const calls = preload.mock.calls.length;
    vi.setSystemTime(WEDNESDAY + 300 * MIN);
    await run();
    expect(preload).toHaveBeenCalledTimes(calls);
  });

  it('is dropped when too few songs are left', async () => {
    setLibrary(5);
    await start();
    const daily = mixes().daily!;
    const lost = daily.ids.slice(0, -2);
    const tracks = h.library.tracks as Record<string, { locations: object }>;
    for (const id of lost) {
      if (tracks[id]) tracks[id].locations = { cloudflare: 'x' };
      else delete (h.songs[id] as Song).locations.device;
    }
    preload.mockImplementation(async (id) => {
      if (lost.includes(id)) return 'failed';
      (h.songs[id] as Song).locations.device = true;
      return 'ready';
    });
    downloadForMix.mockResolvedValue(false);
    // With nothing arriving for them, each failure takes an hour to count.
    for (let minute = 0; minute <= 400; minute += 10) {
      vi.setSystemTime(WEDNESDAY + minute * MIN);
      await run();
    }
    expect(mixes().daily?.ids).not.toEqual(daily.ids);
    for (const id of mixes().daily?.ids ?? []) expect(lost).not.toContain(id);
  });
});

describe('data of the 0.23', () => {
  function saveOld(complete: boolean) {
    const songs = (h.similar as { adopt(v: unknown[]): string[] }).adopt(freshVideos().slice(0, 3));
    if (complete) for (const id of songs) (h.songs[id] as Song).locations.device = true;
    const daily = { kind: 'daily', key: '2026-12-22', builtAt: 1, ids: ['o1', ...songs] };
    h.kv.set('mixes-v1', { home: 'device', mixes: { daily: { ...daily, newIds: songs } } });
    h.online = false;
    return songs;
  }

  it('shows a complete one at once', async () => {
    saveOld(true);
    await start();
    expect(mixes().daily?.key).toBe('2026-12-23');
    expect(h.kv.get('mixes-v1')).toBeNull();
  });

  it('shows an incomplete one when it is', async () => {
    saveOld(false);
    await start();
    expect(mixes().daily).toBeUndefined();
    h.online = true;
    await run();
    expect(mixes().daily?.ids).toHaveLength(4);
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
    expect(ids.length).toBeLessThan(daily!.ids.length);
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
