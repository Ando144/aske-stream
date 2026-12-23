import { beforeEach, describe, expect, it, vi } from 'vitest';

/** In-memory IndexedDB and Cache Storage, so the real stores and audio cache run on top. */
const fake = vi.hoisted(() => {
  const stores = new Map<string, Map<string, unknown>>();
  const store = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name)!;
  };
  const db = {
    get: async (name: string, key: string) => store(name).get(key),
    getAll: async (name: string) => [...store(name).values()],
    getAllKeys: async (name: string) => [...store(name).keys()],
    put: async (name: string, value: { id?: string; trackId?: string }, key?: string) => {
      store(name).set(key ?? value.trackId ?? value.id!, value);
    },
    delete: vi.fn(async (name: string, key: string) => {
      store(name).delete(key);
    }),
  };
  return { stores, store, db };
});

vi.mock('../src/offline/db', () => ({
  getDb: async () => fake.db,
  kvGet: async (key: string) => fake.db.get('kv', key),
}));
vi.mock('../src/stores/library', async () => {
  const { create } = await import('zustand');
  return { useLibrary: create(() => ({})) };
});
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/storage/drive/home', () => ({ driveAudio: vi.fn() }));

import { wipeCloudflareCopy } from '../src/offline/cloudflareWipe';
import { useLibrary } from '../src/stores/library';
import { useOffline } from '../src/stores/offline';

const cacheStorage = new Map<string, Map<string, Response>>();
const bucket = (name: string) => {
  if (!cacheStorage.has(name)) cacheStorage.set(name, new Map());
  return cacheStorage.get(name)!;
};
const fakeCaches = {
  open: async (name: string) => ({
    keys: async () => [...bucket(name).keys()].map((url) => new Request(url)),
    match: async (req: Request) => bucket(name).get(req.url),
    put: async (req: Request, res: Response) => void bucket(name).set(req.url, res),
    delete: async (req: Request) => bucket(name).delete(req.url),
  }),
  delete: vi.fn(async (name: string) => cacheStorage.delete(name)),
};

const cachedAudio = () =>
  [...bucket('aske-audio-v1').keys()].map((url) => url.split('/').pop()).sort();
const kv = () => [...fake.store('kv').keys()].sort();

const library = (ids: string[]) => ({
  etag: 'e',
  savedAt: 1,
  library: { tracks: ids.map((id) => ({ id })), playlists: [], folders: [] },
});
const entry = (trackId: string) => ({
  trackId,
  mode: 'pinned' as const,
  durationMs: 1,
  sizeBytes: 1,
  downloadedAt: 1,
  listenedAt: null,
});
const track = (id: string, home: 'cloudflare' | 'drive') => ({
  id,
  durationMs: 1,
  hasCover: false,
  locations: { [home]: id },
});

/** Songs saved for offline: cf1 (Cloudflare), dr1 (Drive) and new1 (in no saved library yet). */
async function seed() {
  await fake.db.put('kv', library(['cf1']) as never, 'library:cloudflare');
  await fake.db.put('kv', library(['dr1']) as never, 'library:drive');
  for (const id of ['cf1', 'dr1', 'new1']) {
    await fake.db.put('offline', entry(id));
    bucket('aske-audio-v1').set(`https://app/offline-audio/${id}`, new Response('x'));
  }
  bucket('aske-covers').set('https://app/media/cover/cf1', new Response('x'));
  for (const name of ['tracks', 'playlists', 'local-extras']) {
    await fake.db.put(name, { id: 'mine' });
  }
}

beforeEach(async () => {
  fake.stores.clear();
  cacheStorage.clear();
  vi.clearAllMocks();
  vi.stubGlobal('caches', fakeCaches);
  vi.stubGlobal('location', { origin: 'https://app' });
  vi.stubGlobal('navigator', { onLine: true });
  useOffline.setState({ entries: {}, downloading: {}, running: false, ready: false });
  useLibrary.setState({
    loaded: true,
    error: 'old',
    tracks: {},
    order: ['cf1'],
    playlists: [],
    folders: [],
  });
  await seed();
});

describe('wipeCloudflareCopy', () => {
  it('removes the Cloudflare copy and keeps Drive and the songs of this phone', async () => {
    await wipeCloudflareCopy(true);

    expect(cachedAudio()).toEqual(['dr1']);
    expect([...fake.store('offline').keys()]).toEqual(['dr1']);
    expect(kv()).toEqual(['library:drive']);
    expect(cacheStorage.has('aske-covers')).toBe(false);
    for (const name of ['tracks', 'playlists', 'local-extras']) {
      expect([...fake.store(name).keys()]).toEqual(['mine']);
    }
    expect(useLibrary.getState()).toMatchObject({
      loaded: false,
      error: null,
      tracks: {},
      order: [],
      playlists: [],
      folders: [],
    });
  });

  it('only forgets Cloudflare songs when another storage is in use', async () => {
    useOffline.setState({ entries: { cf1: entry('cf1'), dr1: entry('dr1') } });

    await wipeCloudflareCopy(false);

    expect(cachedAudio()).toEqual(['dr1', 'new1']);
    expect(Object.keys(useOffline.getState().entries)).toEqual(['dr1']);
    expect(useLibrary.getState().order).toEqual(['cf1']);
    expect(kv()).toEqual(['library:drive']);
  });

  it('can run twice', async () => {
    await wipeCloudflareCopy(true);
    await expect(wipeCloudflareCopy(true)).resolves.toBeUndefined();
    expect(cachedAudio()).toEqual(['dr1']);
  });

  it('throws after trying the rest, keeping the list it needs to try again', async () => {
    fake.db.delete.mockRejectedValueOnce(new Error('disk'));

    await expect(wipeCloudflareCopy(false)).rejects.toThrow('disk');

    expect(cacheStorage.has('aske-covers')).toBe(false);
    expect(kv()).toContain('library:cloudflare');
    await wipeCloudflareCopy(false);
    expect([...fake.store('offline').keys()].sort()).toEqual(['dr1', 'new1']);
    expect(kv()).toEqual(['library:drive']);
  });
});

describe('work in progress during a wipe', () => {
  /** A download that stays on the network until `finish` is called. */
  function slowFetch() {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => (finish = resolve));
    const fetchMock = vi.fn(async () => {
      await gate;
      return new Response('audio');
    });
    vi.stubGlobal('fetch', fetchMock);
    return { finish, fetchMock };
  }

  it('does not keep a song whose download was running', async () => {
    useLibrary.setState({ tracks: { cf2: track('cf2', 'cloudflare') } as never });
    const { finish, fetchMock } = slowFetch();
    const pinning = useOffline.getState().pin(['cf2']);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await wipeCloudflareCopy(true);
    finish();
    await pinning;

    expect(cachedAudio()).toEqual(['dr1']);
    expect([...fake.store('offline').keys()]).toEqual(['dr1']);
    expect(useOffline.getState().entries.cf2).toBeUndefined();
  });

  it('keeps a running download that is not part of the wipe', async () => {
    await fake.db.put('kv', library(['dr1', 'dr2']) as never, 'library:drive');
    useLibrary.setState({ tracks: { dr2: track('dr2', 'cloudflare') } as never });
    const { finish, fetchMock } = slowFetch();
    const pinning = useOffline.getState().pin(['dr2']);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await wipeCloudflareCopy(true);
    finish();
    await pinning;

    expect(cachedAudio()).toEqual(['dr1', 'dr2']);
    expect(useOffline.getState().entries.dr2).toBeDefined();
  });

  it('does not adopt a song forgotten meanwhile', async () => {
    const adopting = useOffline.getState().adopt('cf2', new Blob(['x']), 1);
    const forgetting = useOffline.getState().forgetTracks(() => true);
    await Promise.all([adopting, forgetting]);

    expect(cachedAudio()).toEqual([]);
    expect(fake.store('offline').size).toBe(0);
    expect(useOffline.getState().entries).toEqual({});
  });

  it('does not bring entries back when init() finishes late', async () => {
    const loading = useOffline.getState().init();
    await Promise.all([loading, useOffline.getState().forgetTracks((id) => id === 'cf1')]);

    expect(useOffline.getState().entries.cf1).toBeUndefined();
    expect(cachedAudio()).toEqual(['dr1', 'new1']);
  });
});
