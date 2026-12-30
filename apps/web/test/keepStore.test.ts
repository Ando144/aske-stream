import { LIMITS } from '@aske/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  function fakeStore<T extends object>(initial: T) {
    const listeners = new Set<(s: T, prev: T) => void>();
    let state = initial;
    return {
      getState: () => state,
      subscribe(listener: (s: T, prev: T) => void) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      set(patch: Partial<T>) {
        const prev = state;
        state = { ...state, ...patch };
        for (const fn of listeners) fn(state, prev);
      },
      reset(next: T) {
        listeners.clear();
        state = next;
      },
    };
  }
  return {
    library: fakeStore<Record<string, unknown>>({}),
    downloads: fakeStore<Record<string, unknown>>({}),
    storage: new Map<string, string>(),
    online: [] as (() => void)[],
    toast: vi.fn(),
    keep: vi.fn(),
    addToPlaylist: vi.fn(),
    createPlaylist: vi.fn(),
  };
});

vi.mock('../src/stores/library', () => ({ useLibrary: h.library }));
vi.mock('../src/stores/downloads', () => ({ useDownloads: h.downloads }));
vi.mock('../src/stores/similar', () => ({
  useSimilar: { getState: () => ({ keep: h.keep, tracks: { 'sg-v': { title: 'Song' } } }) },
}));
vi.mock('../src/stores/setup', () => ({
  useSetup: { getState: () => ({ config: { home: 'drive' } }) },
}));
vi.mock('../src/stores/ui', () => ({ toast: h.toast }));

interface List {
  id: string;
  name: string;
  trackIds: string[];
}
const KEY = 'aske:keep-pending-v1';
const DAY = 24 * 3600 * 1000;
const list = (id: string, trackIds: string[] = []): List => ({ id, name: id, trackIds });
const saved = { s1: { id: 's1', source: 'youtube', sourceRef: 'v', locations: { drive: true } } };
const lists = () => h.library.getState().playlists as List[];
const flush = () => new Promise((r) => setTimeout(r, 0));
const stored = () => JSON.parse(h.storage.get(KEY) ?? '[]') as unknown[];
const download = (status: string) =>
  h.downloads.set({ jobs: [{ id: 'j', videoId: 'v', status, createdAt: 1 }] });

let useKeep: (typeof import('../src/stores/keep'))['useKeep'];
let t: (typeof import('../src/i18n'))['t'];

/** A fresh store, as after opening the app again. */
async function load() {
  vi.resetModules();
  ({ useKeep } = await import('../src/stores/keep'));
  ({ t } = await import('../src/i18n'));
}

async function start() {
  useKeep.getState().init();
  await flush();
}

beforeEach(async () => {
  vi.clearAllMocks();
  h.storage.clear();
  h.online.length = 0;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => h.storage.get(k) ?? null,
    setItem: (k: string, v: string) => void h.storage.set(k, v),
  });
  vi.stubGlobal('window', {
    addEventListener: (_e: string, fn: () => void) => void h.online.push(fn),
  });
  vi.stubGlobal('navigator', { onLine: true, language: 'en' });
  h.keep.mockResolvedValue(true);
  h.addToPlaylist.mockImplementation(async (id: string, ids: string[]) => {
    h.library.set({
      playlists: lists().map((p) =>
        p.id === id ? { ...p, trackIds: [...p.trackIds, ...ids] } : p,
      ),
    });
  });
  h.createPlaylist.mockImplementation(async (name: string, ids: string[] = []) => {
    const made = { id: 'new', name, trackIds: ids };
    h.library.set({ playlists: [...lists(), made] });
    return made;
  });
  h.library.reset({
    tracks: {},
    loaded: true,
    playlists: [list('p', ['a', 'b'])],
    addToPlaylist: h.addToPlaylist,
    createPlaylist: h.createPlaylist,
  });
  h.downloads.reset({ jobs: [] });
  await load();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('open', () => {
  it('shows the sheet and is saving before keep resolves', () => {
    h.keep.mockReturnValue(new Promise(() => undefined));
    useKeep.getState().open('sg-v');
    expect(useKeep.getState().sheet).toEqual({ suggestionId: 'sg-v' });
    expect(useKeep.getState().sending.v).toBe(true);
    expect(h.keep).toHaveBeenCalledWith('sg-v');
  });

  it('stops sending when keep ends', async () => {
    useKeep.getState().open('sg-v');
    await flush();
    expect(useKeep.getState().sending).toEqual({});
  });

  it('does not download again what is saved or on its way', () => {
    download('downloading');
    useKeep.getState().open('sg-v');
    h.downloads.set({ jobs: [] });
    h.library.set({ tracks: saved });
    useKeep.getState().open('sg-v');
    expect(h.keep).not.toHaveBeenCalled();
  });

  it('retries after a failed download and drops the old pending additions', async () => {
    await useKeep.getState().addTo('sg-v', 'p');
    download('error');
    useKeep.getState().open('sg-v');
    expect(h.keep).toHaveBeenCalledTimes(1);
    expect(stored()).toEqual([]);
  });

  it('tells when keep fails', async () => {
    h.keep.mockRejectedValue(new Error('boom'));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    useKeep.getState().open('sg-v');
    await flush();
    expect(h.toast).toHaveBeenCalledWith(t('similar.keepFailed', { title: 'Song' }), 'error');
    expect(useKeep.getState().sending).toEqual({});
  });

  it('closes the sheet for a song nobody knows', async () => {
    h.keep.mockResolvedValue(false);
    useKeep.getState().open('sg-v');
    await flush();
    expect(useKeep.getState().sheet).toBeNull();
  });
});

describe('addTo', () => {
  it('adds at once when the song is saved', async () => {
    h.library.set({ tracks: saved });
    useKeep.getState().open('sg-v');
    await useKeep.getState().addTo('sg-v', 'p');
    expect(h.addToPlaylist).toHaveBeenCalledWith('p', ['s1']);
    expect(useKeep.getState().sheet).toBeNull();
    expect(stored()).toEqual([]);
  });

  it('writes it down once while the song downloads', async () => {
    await useKeep.getState().addTo('sg-v', 'p');
    await useKeep.getState().addTo('sg-v', 'p');
    expect(stored()).toHaveLength(1);
    expect(useKeep.getState().pending).toHaveLength(1);
    expect(h.toast).toHaveBeenCalledWith(t('similar.keepQueued', { name: 'p' }));
  });

  it('leaves nothing pending for a full playlist', async () => {
    const full = Array.from({ length: LIMITS.playlistMaxTracks }, (_, i) => `x${i}`);
    h.library.set({ playlists: [list('p', full)] });
    await useKeep.getState().addTo('sg-v', 'p');
    expect(stored()).toEqual([]);
    expect(h.toast).toHaveBeenCalledWith(
      t('toast.playlistFull', { max: LIMITS.playlistMaxTracks, name: 'p', free: 0 }),
    );
  });
});

describe('createAndAdd', () => {
  it('creates the playlist with the saved song', async () => {
    h.library.set({ tracks: saved });
    await useKeep.getState().createAndAdd('sg-v', 'Nueva');
    expect(h.createPlaylist).toHaveBeenCalledWith('Nueva', ['s1']);
    expect(stored()).toEqual([]);
  });

  it('creates it empty and waits for the download', async () => {
    await useKeep.getState().createAndAdd('sg-v', 'Nueva');
    expect(h.createPlaylist).toHaveBeenCalledWith('Nueva');
    expect(useKeep.getState().pending).toMatchObject([{ videoId: 'v', playlistId: 'new' }]);
  });
});

describe('pending additions', () => {
  const pend = (at = Date.now(), playlistId = 'p') =>
    h.storage.set(KEY, JSON.stringify([{ videoId: 'v', playlistId, at }]));

  it('adds at the end when the download ends, also after restarting', async () => {
    await useKeep.getState().addTo('sg-v', 'p');
    await load();
    await start();
    expect(h.addToPlaylist).not.toHaveBeenCalled();
    h.library.set({ tracks: saved });
    await flush();
    expect(h.addToPlaylist).toHaveBeenCalledTimes(1);
    expect(h.addToPlaylist).toHaveBeenCalledWith('p', ['s1'], true);
    expect(lists()[0]!.trackIds).toEqual(['a', 'b', 's1']);
    expect(stored()).toEqual([]);
  });

  it('forgets the ones older than 30 days', async () => {
    pend(Date.now() - 31 * DAY);
    await start();
    expect(useKeep.getState().pending).toEqual([]);
    expect(stored()).toEqual([]);
  });

  it('keeps everything while the library is not loaded', async () => {
    pend(Date.now(), 'gone');
    h.library.set({ loaded: false });
    await start();
    expect(stored()).toHaveLength(1);
  });

  it('drops the ones of a deleted playlist', async () => {
    pend(Date.now(), 'gone');
    await start();
    expect(stored()).toEqual([]);
  });

  it('keeps it offline and adds it when internet is back', async () => {
    pend();
    vi.stubGlobal('navigator', { onLine: false });
    h.library.set({ tracks: saved });
    await start();
    expect(h.addToPlaylist).not.toHaveBeenCalled();
    expect(stored()).toHaveLength(1);
    vi.stubGlobal('navigator', { onLine: true });
    for (const fn of h.online) fn();
    await flush();
    expect(stored()).toEqual([]);
  });

  it('keeps it for another try when adding fails', async () => {
    pend();
    h.addToPlaylist.mockImplementation(async () => undefined);
    h.library.set({ tracks: saved });
    await start();
    expect(stored()).toHaveLength(1);
  });

  it('drops it with a notice when the playlist is full', async () => {
    pend();
    const full = Array.from({ length: LIMITS.playlistMaxTracks }, (_, i) => `x${i}`);
    h.addToPlaylist.mockImplementation(async () => undefined);
    h.library.set({ tracks: saved, playlists: [list('p', full)] });
    await start();
    expect(h.addToPlaylist).toHaveBeenCalledWith('p', ['s1'], false);
    expect(stored()).toEqual([]);
  });

  it('drops it with a notice when the song stayed on the phone', async () => {
    pend();
    h.addToPlaylist.mockImplementation(async () => undefined);
    h.library.set({ tracks: { s1: { ...saved.s1, locations: { device: true } } } });
    await start();
    expect(h.addToPlaylist).toHaveBeenCalledWith('p', ['s1'], false);
    expect(stored()).toEqual([]);
  });
});

describe('failed downloads', () => {
  it('warns once about a song saved in this session', async () => {
    await start();
    useKeep.getState().open('sg-v');
    download('downloading');
    download('error');
    download('error');
    expect(h.toast).toHaveBeenCalledTimes(1);
    expect(h.toast).toHaveBeenCalledWith(t('similar.keepFailed', { title: 'Song' }), 'error');
  });

  it('says nothing about older failures', async () => {
    await start();
    download('error');
    expect(h.toast).not.toHaveBeenCalled();
  });
});
