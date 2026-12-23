import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Playlist } from '@aske/shared';
import type { LocalTrack } from '../src/storage/types';

const fake = vi.hoisted(() => ({
  kind: 'device' as string,
  kv: new Map<string, unknown>(),
  load: vi.fn(),
}));

vi.mock('../src/stores/setup', () => ({
  getHome: () => ({ load: fake.load }),
  useSetup: { getState: () => ({ config: { home: fake.kind } }) },
}));
vi.mock('../src/offline/db', () => ({
  kvGet: async (key: string) => fake.kv.get(key),
  kvSet: async (key: string, value: unknown) => void fake.kv.set(key, value),
}));
vi.mock('../src/storage/localExtras', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/storage/localExtras')>()),
  listLocalExtras: async () => [],
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/stores/connectivity', () => ({
  useConnectivity: { getState: () => ({ reportTrouble() {} }) },
}));

import { useLibrary } from '../src/stores/library';

const track = (id: string) => ({ id, title: id, createdAt: 1, locations: {} }) as LocalTrack;
const library = (ids: string[]) => ({
  tracks: ids.map(track),
  playlists: [{ id: `p-${ids[0]}`, name: 'List', trackIds: ids } as unknown as Playlist],
  folders: [],
});
const fresh = (ids: string[]) => ({ etag: `e-${ids[0]}`, ...library(ids) });
const cache = (home: string, ids: string[]) =>
  fake.kv.set(`library:${home}`, { etag: `e-${ids[0]}`, library: library(ids), savedAt: 1 });
const cachedIds = (home: string) =>
  (fake.kv.get(`library:${home}`) as { library: { tracks: LocalTrack[] } }).library.tracks.map(
    (tr) => tr.id,
  );
const state = () => useLibrary.getState();

function deferred() {
  let resolve!: (value: unknown) => void;
  let reject!: (err: Error) => void;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Records every id that leaves `tracks`, which is what makes the player forget songs. */
function watchRemoved() {
  const removed: string[] = [];
  const stop = useLibrary.subscribe((s, prev) => {
    removed.push(...Object.keys(prev.tracks).filter((id) => !(id in s.tracks)));
  });
  return { removed, stop };
}

async function loadHome(home: string, ids: string[]) {
  fake.kind = home;
  fake.load.mockResolvedValueOnce(fresh(ids));
  await state().load();
}

beforeEach(async () => {
  vi.clearAllMocks();
  fake.kv.clear();
  useLibrary.setState({ loaded: false, loading: false, error: null });
  await loadHome('device', ['dev1', 'both']);
});

describe('changing the storage with the app open', () => {
  it('shows the saved copy of a home that has nothing new', async () => {
    cache('drive', ['drv1']);
    fake.kind = 'drive';
    fake.load.mockResolvedValueOnce(null);
    await state().load();
    expect(state().order).toEqual(['drv1']);
    expect(Object.keys(state().tracks)).toEqual(['drv1']);
    expect(state().playlists.map((p) => p.id)).toEqual(['p-drv1']);
    expect(state().loaded).toBe(true);
  });

  it('shows the saved copy when the home cannot be reached', async () => {
    cache('drive', ['drv1']);
    fake.kind = 'drive';
    fake.load.mockRejectedValueOnce(new Error('offline'));
    await state().load();
    expect(state().order).toEqual(['drv1']);
    expect(state().error).toBeNull();
  });

  it('is not loaded and lists nothing while a home without copy is being read', async () => {
    const answer = deferred();
    fake.kind = 'drive';
    fake.load.mockReturnValueOnce(answer.promise);
    const done = state().load();
    await vi.waitFor(() => expect(fake.load).toHaveBeenCalledTimes(2));
    expect(state()).toMatchObject({ loaded: false, order: [], playlists: [], folders: [] });
    answer.resolve(fresh(['drv1']));
    await done;
    expect(state().order).toEqual(['drv1']);
    expect(Object.keys(state().tracks)).toEqual(['drv1']);
  });

  it('keeps nothing of the old home when the new one fails and has no copy', async () => {
    fake.kind = 'drive';
    fake.load.mockRejectedValueOnce(new Error('broken'));
    await state().load();
    expect(state()).toMatchObject({ loaded: false, tracks: {}, order: [], error: 'broken' });
    expect(cachedIds('device')).toEqual(['dev1', 'both']);
    expect(fake.kv.has('library:drive')).toBe(false);
  });

  it.each([
    ['with a saved copy', true],
    ['without a saved copy', false],
  ])('never drops a song both homes have (%s)', async (_name, saved) => {
    if (saved) cache('drive', ['drv1', 'both']);
    const { removed, stop } = watchRemoved();
    await loadHome('drive', ['drv1', 'both']);
    stop();
    expect(removed).toEqual(['dev1']);
  });

  it('does not save the old library as the copy of the new home', async () => {
    const answer = deferred();
    fake.kind = 'drive';
    fake.load.mockReturnValueOnce(answer.promise);
    const done = state().load();
    await vi.waitFor(() => expect(fake.load).toHaveBeenCalledTimes(2));
    state().upsertTracks([track('new')]);
    expect(fake.kv.has('library:drive')).toBe(false);
    answer.resolve(fresh(['drv1']));
    await done;
    expect(cachedIds('drive')).toEqual(['drv1']);
  });
});

describe('a load of the previous home still in flight', () => {
  it.each([
    ['answers', (old: ReturnType<typeof deferred>) => old.resolve(fresh(['late']))],
    ['fails', (old: ReturnType<typeof deferred>) => old.reject(new Error('late'))],
  ])('does not block the new one and is ignored when it %s', async (_name, settle) => {
    const old = deferred();
    fake.load.mockReturnValueOnce(old.promise);
    const first = state().load();
    await vi.waitFor(() => expect(fake.load).toHaveBeenCalledTimes(2));
    await loadHome('drive', ['drv1']);
    expect(state().order).toEqual(['drv1']);
    settle(old);
    await first;
    expect(state()).toMatchObject({ order: ['drv1'], loaded: true, loading: false, error: null });
    expect(cachedIds('drive')).toEqual(['drv1']);
    expect(cachedIds('device')).toEqual(['dev1', 'both']);
  });

  it('is dropped when the home changed and nothing else was asked for', async () => {
    const old = deferred();
    fake.load.mockReturnValueOnce(old.promise);
    const first = state().load();
    await vi.waitFor(() => expect(fake.load).toHaveBeenCalledTimes(2));
    fake.kind = 'drive';
    old.resolve(fresh(['late']));
    await first;
    expect(state().order).toEqual(['dev1', 'both']);
    expect(state().loading).toBe(false);
    expect(fake.kv.has('library:drive')).toBe(false);
  });
});

describe('reloading the same home', () => {
  it('never empties the library', async () => {
    const seen: number[] = [];
    const stop = useLibrary.subscribe((s) => {
      seen.push(s.loaded ? s.order.length : 0);
    });
    await loadHome('device', ['dev1', 'both']);
    fake.load.mockResolvedValueOnce(null);
    await state().load();
    fake.load.mockRejectedValueOnce(new Error('offline'));
    await state().load();
    stop();
    expect(Math.min(...seen)).toBe(2);
  });

  it('changes nothing and saves nothing when the library is the same', async () => {
    const { tracks, order, playlists, folders } = state();
    const saved = fake.kv.get('library:device');
    await loadHome('device', ['dev1', 'both']);
    expect(state().tracks).toBe(tracks);
    expect(state().order).toBe(order);
    expect(state().playlists).toBe(playlists);
    expect(state().folders).toBe(folders);
    expect(fake.kv.get('library:device')).toBe(saved);
  });

  it('saves again a copy that lost its ETag', async () => {
    const saved = fake.kv.get('library:device') as object;
    fake.kv.set('library:device', { ...saved, etag: '' });
    await loadHome('device', ['dev1', 'both']);
    expect(fake.kv.get('library:device')).toMatchObject({ etag: 'e-dev1' });
  });

  it('does not start a second load while one is running', async () => {
    const answer = deferred();
    fake.load.mockReturnValueOnce(answer.promise);
    const first = state().load();
    await state().load();
    answer.resolve(null);
    await first;
    expect(fake.load).toHaveBeenCalledTimes(2);
  });
});
