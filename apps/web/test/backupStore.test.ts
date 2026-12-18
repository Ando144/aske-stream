import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PendingRestore } from '../src/backup/pending';
import type { PlaylistRestore, RestorePlan } from '../src/backup/types';

const h = vi.hoisted(() => ({
  native: false,
  wifi: undefined as boolean | undefined,
  kv: new Map<string, unknown>(),
  enqueue: vi.fn(async (items: unknown[], _opts?: unknown) => items.length),
  createPlaylist: vi.fn(),
  addToPlaylist: vi.fn(async () => undefined),
  createFolder: vi.fn(async () => undefined),
  movePlaylist: vi.fn(async () => undefined),
  setPlaylistHidden: vi.fn(async () => undefined),
  likeMany: vi.fn(async () => undefined),
  saveStation: vi.fn(async () => undefined),
  radioLoad: vi.fn(async () => undefined),
}));

vi.mock('../src/native/platform', () => ({
  get isNative() {
    return h.native;
  },
}));
vi.mock('../src/lib/power', () => ({ isOnWifi: () => h.wifi }));
vi.mock('../src/offline/db', () => ({
  kvGet: vi.fn(async (k: string) => h.kv.get(k)),
  kvSet: vi.fn(async (k: string, v: unknown) => void h.kv.set(k, v)),
}));
const deliver = vi.hoisted(() => vi.fn());
vi.mock('../src/export/deliver', () => ({ deliverTextFile: deliver }));
vi.mock('../src/stores/setup', () => ({ getHome: () => ({ saveStation: h.saveStation }) }));
vi.mock('../src/stores/radio', () => ({
  useRadio: { getState: () => ({ stations: [], loaded: true, load: h.radioLoad }) },
}));
vi.mock('../src/stores/downloads', () => ({
  useDownloads: { getState: () => ({ enqueue: h.enqueue }) },
}));
vi.mock('../src/stores/library', async () => {
  const { create } = await import('zustand');
  const useLibrary = create(() => ({
    tracks: {} as Record<string, unknown>,
    playlists: [],
    folders: [] as { id: string; name: string }[],
    createPlaylist: h.createPlaylist,
    addToPlaylist: h.addToPlaylist,
    createFolder: h.createFolder,
    movePlaylist: h.movePlaylist,
    setPlaylistHidden: h.setPlaylistHidden,
    likeMany: h.likeMany,
  }));
  return { useLibrary };
});
// Real findInLibrary reads the mocked library store.

type Mods = {
  useBackup: typeof import('../src/stores/backup').useBackup;
  useLibrary: { setState(s: object): void };
};
async function load(): Promise<Mods> {
  vi.resetModules();
  const { useBackup } = await import('../src/stores/backup');
  const { useLibrary } = (await import('../src/stores/library')) as unknown as Mods;
  return { useBackup, useLibrary };
}

const song = (id: string, liked = false) => ({ videoId: id, title: id, artist: 'a', liked });
const pl = (over: Partial<PlaylistRestore>): PlaylistRestore => ({
  name: 'X',
  existingId: null,
  folder: null,
  hidden: false,
  addTrackIds: [],
  ...over,
});
const planWith = (over: Partial<RestorePlan>): RestorePlan =>
  ({
    playlists: [],
    folders: [],
    likeTrackIds: [],
    stations: [],
    pending: [],
    pendingPlaylists: [],
    lost: [],
    counts: {
      songsPresent: 3,
      songsToDownload: 0,
      songsLost: 1,
      playlistsNew: 1,
      playlistsMerged: 0,
      stationsNew: 0,
      likes: 0,
      overflow: 0,
    },
    ...over,
  }) as RestorePlan;

const listeners: Record<string, () => void> = {};
beforeEach(() => {
  vi.clearAllMocks();
  h.native = false;
  h.wifi = undefined;
  h.kv.clear();
  for (const k of Object.keys(listeners)) delete listeners[k];
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('document', {
    visibilityState: 'visible',
    addEventListener: vi.fn((e: string, fn: () => void) => void (listeners['doc:' + e] = fn)),
  });
  vi.stubGlobal('window', {
    addEventListener: vi.fn((e: string, fn: () => void) => void (listeners['win:' + e] = fn)),
  });
  let n = 0;
  h.createPlaylist.mockImplementation(async () => ({ id: `new${++n}` }));
});

describe('apply: playlists with the same name', () => {
  it('joins them into one playlist and adds the songs of the later one', async () => {
    const { useBackup } = await load();
    const plan = planWith({
      playlists: [
        pl({ name: 'Rock', addTrackIds: ['t1'] }),
        pl({ name: '  rock ', addTrackIds: ['t2'] }),
      ],
    });
    useBackup.setState({ preview: { plan, fileName: 'f.json' } });
    await useBackup.getState().apply('now');
    expect(h.createPlaylist).toHaveBeenCalledTimes(1);
    expect(h.createPlaylist).toHaveBeenCalledWith('Rock', ['t1']);
    expect(h.addToPlaylist).toHaveBeenCalledWith('new1', ['t2'], true);
  });

  it('adds to the existing playlist instead of creating one', async () => {
    const { useBackup } = await load();
    const plan = planWith({ playlists: [pl({ existingId: 'p9', addTrackIds: ['t1'] })] });
    useBackup.setState({ preview: { plan, fileName: 'f.json' } });
    await useBackup.getState().apply('now');
    expect(h.createPlaylist).not.toHaveBeenCalled();
    expect(h.addToPlaylist).toHaveBeenCalledWith('p9', ['t1'], true);
  });

  it('moves into its folder and hides a new playlist', async () => {
    const { useBackup, useLibrary } = await load();
    useLibrary.setState({ folders: [{ id: 'f1', name: 'Gym' }] });
    const plan = planWith({ playlists: [pl({ name: 'A', folder: ' gym', hidden: true })] });
    useBackup.setState({ preview: { plan, fileName: 'f.json' } });
    await useBackup.getState().apply('now');
    expect(h.movePlaylist).toHaveBeenCalledWith('new1', 'f1');
    expect(h.setPlaylistHidden).toHaveBeenCalledWith('new1', true);
  });

  it('returns apply_failed and keeps no half state when the library throws', async () => {
    const { useBackup } = await load();
    h.createPlaylist.mockRejectedValueOnce(new Error('boom'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const plan = planWith({ playlists: [pl({ name: 'A' })] });
    useBackup.setState({ preview: { plan, fileName: 'f.json' } });
    expect(await useBackup.getState().apply('now')).toBeNull();
    expect(useBackup.getState().error).toBe('apply_failed');
    expect(useBackup.getState().applying).toBe(false);
    expect(useBackup.getState().preview).not.toBeNull();
  });

  it('does nothing without a preview', async () => {
    const { useBackup } = await load();
    expect(await useBackup.getState().apply('now')).toBeNull();
  });
});

describe('apply: web has no downloader', () => {
  it('reports needsPhone and stores no pending list', async () => {
    const { useBackup } = await load();
    const plan = planWith({ pending: [song('a'), song('b')] });
    useBackup.setState({ preview: { plan, fileName: 'f.json' } });
    const r = await useBackup.getState().apply('now');
    expect(r).toMatchObject({ needsPhone: 2, queued: 0, added: 3, lost: 1 });
    expect(h.enqueue).not.toHaveBeenCalled();
    expect(useBackup.getState().pending).toBeNull();
    expect(useBackup.getState().preview).toBeNull();
  });

  it('reports zero needsPhone when nothing is missing', async () => {
    const { useBackup } = await load();
    useBackup.setState({ preview: { plan: planWith({}), fileName: 'f.json' } });
    expect(await useBackup.getState().apply('now')).toMatchObject({ needsPhone: 0, queued: 0 });
  });
});

describe('apply: native pending', () => {
  const plan = () =>
    planWith({
      pending: [song('a', true), song('b'), song('c')],
      pendingPlaylists: [{ name: 'P', items: [song('a', true), song('b')] }],
    });

  it("'later' saves the pending list without downloading", async () => {
    h.native = true;
    const { useBackup } = await load();
    useBackup.setState({ preview: { plan: plan(), fileName: 'f.json' } });
    const r = await useBackup.getState().apply('later');
    expect(h.enqueue).not.toHaveBeenCalled();
    expect(r).toMatchObject({ queued: 0, needsPhone: 0 });
    expect(useBackup.getState().pending).toMatchObject({ mode: 'later', likes: ['a'] });
    expect(h.kv.get('backup-pending')).toMatchObject({ mode: 'later' });
  });

  it("'wifi' saves with wifi mode and does not download yet", async () => {
    h.native = true;
    const { useBackup } = await load();
    useBackup.setState({ preview: { plan: plan(), fileName: 'f.json' } });
    await useBackup.getState().apply('wifi');
    expect(h.enqueue).not.toHaveBeenCalled();
    expect(useBackup.getState().pending?.mode).toBe('wifi');
  });

  it("'now' queues playlists then loose songs and keeps only the likes", async () => {
    h.native = true;
    const { useBackup } = await load();
    useBackup.setState({ preview: { plan: plan(), fileName: 'f.json' } });
    const r = await useBackup.getState().apply('now');
    expect(h.enqueue).toHaveBeenCalledTimes(2);
    expect(h.enqueue.mock.calls[0]?.[1]).toMatchObject({
      playlistName: 'P',
      playlistMode: 'merge',
    });
    expect(h.enqueue.mock.calls[1]?.[0]).toEqual([{ videoId: 'c', title: 'c', author: 'a' }]);
    expect(r?.queued).toBe(3);
    const p = useBackup.getState().pending;
    expect(p).toMatchObject({ playlists: [], loose: [], likes: ['a'] });
  });

  it("'now' without likes clears the pending list", async () => {
    h.native = true;
    const { useBackup } = await load();
    const p = planWith({ pending: [song('b')] });
    useBackup.setState({ preview: { plan: p, fileName: 'f.json' } });
    await useBackup.getState().apply('now');
    expect(useBackup.getState().pending).toBeNull();
    expect(h.kv.get('backup-pending')).toBeNull();
  });
});

describe('pending likes', () => {
  const pending = (over: Partial<PendingRestore> = {}): PendingRestore => ({
    createdAt: 1,
    mode: 'later',
    playlists: [],
    loose: [],
    likes: ['a', 'b'],
    ...over,
  });
  const ytTrack = (id: string, ref: string) => ({ id, source: 'youtube', sourceRef: ref });

  it('likes songs that arrived and keeps waiting for the rest', async () => {
    const { useBackup, useLibrary } = await load();
    useBackup.setState({ pending: pending() });
    await useBackup.getState().init();
    useLibrary.setState({ tracks: { t1: ytTrack('t1', 'a') } });
    await vi.waitFor(() => expect(h.likeMany).toHaveBeenCalledWith(['t1']));
    await vi.waitFor(() => expect(useBackup.getState().pending?.likes).toEqual(['b']));
    expect(h.kv.get('backup-pending')).toMatchObject({ likes: ['b'] });
  });

  it('drops the pending record when the last like is applied and nothing else waits', async () => {
    const { useBackup, useLibrary } = await load();
    useBackup.setState({ pending: pending({ likes: ['a'] }) });
    await useBackup.getState().init();
    useLibrary.setState({ tracks: { t1: ytTrack('t1', 'a') } });
    await vi.waitFor(() => expect(useBackup.getState().pending).toBeNull());
    expect(h.kv.get('backup-pending')).toBeNull();
  });

  it('keeps the record when songs are still to download', async () => {
    const { useBackup, useLibrary } = await load();
    useBackup.setState({ pending: pending({ likes: ['a'], loose: [song('z')] }) });
    await useBackup.getState().init();
    useLibrary.setState({ tracks: { t1: ytTrack('t1', 'a') } });
    await vi.waitFor(() => expect(h.likeMany).toHaveBeenCalled());
    await vi.waitFor(() => expect(useBackup.getState().pending?.likes).toEqual([]));
    expect(useBackup.getState().pending?.loose).toHaveLength(1);
  });

  it('does not like anything when no pending song is in the library', async () => {
    const { useBackup, useLibrary } = await load();
    useBackup.setState({ pending: pending() });
    await useBackup.getState().init();
    useLibrary.setState({ tracks: { t1: ytTrack('t1', 'other') } });
    await new Promise((r) => setTimeout(r, 0));
    expect(h.likeMany).not.toHaveBeenCalled();
  });
});

describe('setPendingMode and auto start', () => {
  const base: PendingRestore = {
    createdAt: 1,
    mode: 'later',
    playlists: [],
    loose: [song('z')],
    likes: [],
  };

  it('switching to wifi on wifi starts the download', async () => {
    h.wifi = true;
    const { useBackup } = await load();
    useBackup.setState({ pending: base });
    await useBackup.getState().setPendingMode('wifi');
    expect(h.enqueue).toHaveBeenCalledTimes(1);
    expect(useBackup.getState().pending).toBeNull();
  });

  it('switching to wifi on mobile data only stores the mode', async () => {
    h.wifi = false;
    const { useBackup } = await load();
    useBackup.setState({ pending: base });
    await useBackup.getState().setPendingMode('wifi');
    expect(h.enqueue).not.toHaveBeenCalled();
    expect(useBackup.getState().pending?.mode).toBe('wifi');
  });

  it("'later' never starts by itself even on wifi", async () => {
    h.wifi = true;
    const { useBackup } = await load();
    useBackup.setState({ pending: { ...base, mode: 'wifi' } });
    await useBackup.getState().setPendingMode('later');
    expect(h.enqueue).not.toHaveBeenCalled();
  });

  it('forgetPending clears memory and storage', async () => {
    const { useBackup } = await load();
    useBackup.setState({ pending: base });
    await useBackup.getState().forgetPending();
    expect(useBackup.getState().pending).toBeNull();
    expect(h.kv.get('backup-pending')).toBeNull();
  });

  it('downloadPending with nothing pending returns 0', async () => {
    const { useBackup } = await load();
    expect(await useBackup.getState().downloadPending()).toBe(0);
  });

  it('init starts a saved wifi pending when already on wifi', async () => {
    h.wifi = true;
    const { useBackup } = await load();
    h.kv.set('backup-pending', { ...base, mode: 'wifi' });
    await useBackup.getState().init();
    expect(h.enqueue).toHaveBeenCalledTimes(1);
  });
});

describe('init', () => {
  it('loads the saved pending list once', async () => {
    const { useBackup } = await load();
    h.kv.set('backup-pending', {
      createdAt: 1,
      mode: 'later',
      playlists: [],
      loose: [],
      likes: ['a'],
    });
    await useBackup.getState().init();
    expect(useBackup.getState().pending?.likes).toEqual(['a']);
  });

  it('is idempotent: listeners are registered only once', async () => {
    const { useBackup } = await load();
    await useBackup.getState().init();
    await useBackup.getState().init();
    const win = (window as unknown as { addEventListener: ReturnType<typeof vi.fn> })
      .addEventListener;
    expect(win).toHaveBeenCalledTimes(1);
    const doc = (document as unknown as { addEventListener: ReturnType<typeof vi.fn> })
      .addEventListener;
    expect(doc).toHaveBeenCalledTimes(1);
  });

  it('does not overwrite a pending list already in memory', async () => {
    const { useBackup } = await load();
    h.kv.set('backup-pending', {
      createdAt: 1,
      mode: 'later',
      playlists: [],
      loose: [],
      likes: [],
    });
    useBackup.setState({
      pending: { createdAt: 2, mode: 'wifi', playlists: [], loose: [], likes: [] },
    });
    await useBackup.getState().init();
    expect(useBackup.getState().pending?.createdAt).toBe(2);
  });
});

describe('apply: keeps an earlier pending list', () => {
  it("'later' adds the new songs to the previous pending list", async () => {
    h.native = true;
    const { useBackup } = await load();
    useBackup.setState({
      pending: {
        createdAt: 1,
        mode: 'later',
        playlists: [],
        loose: [song('old')],
        likes: ['old'],
      },
    });
    const plan = planWith({ pending: [song('new', true)] });
    useBackup.setState({ preview: { plan, fileName: 'f.json' } });
    await useBackup.getState().apply('later');
    const pending = useBackup.getState().pending;
    expect(pending?.loose.map((s) => s.videoId)).toEqual(['old', 'new']);
    expect(pending?.likes).toEqual(['old', 'new']);
  });
});

describe('save', () => {
  it('reports save_too_big when the copy is too large', async () => {
    const { useBackup } = await load();
    deliver.mockRejectedValueOnce(new Error('too_big'));
    expect(await useBackup.getState().save()).toBeNull();
    expect(useBackup.getState().error).toBe('save_too_big');
  });
});
