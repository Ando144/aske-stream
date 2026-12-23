import { useMemo } from 'react';
import { create } from 'zustand';
import { t } from '../i18n';
import { hiddenTrackIds, mainLibraryIds } from '../lib/mainLibrary';
import { isTimeout, withTimeout } from '../lib/timeout';
import { kvGet, kvSet, type CachedLibrary } from '../offline/db';
import { isOnlyOnDevice } from '../storage/localExtras';
import type { LocalTrack } from '../storage/types';
import { useConnectivity } from './connectivity';
import { cacheKey, extrasStore, fromSnapshotWithExtras, homeKind, persist } from './libraryCache';
import { reportError } from './libraryErrors';
import { createFolderActions } from './libraryFolderActions';
import { createPlaylistActions } from './libraryPlaylistActions';
import { reconcileLibrary, sameData } from './libraryReconcile';
import type { LibraryCtx, LibraryState } from './libraryState';
import { createTrackActions } from './libraryTrackActions';
import { getHome } from './setup';
import { toast } from './ui';

export type { LibraryState };

// A big library can take longer than the connectivity probe.
const LOAD_TIMEOUT_MS = 20_000;

function createContext(set: LibraryCtx['set'], get: LibraryCtx['get']): LibraryCtx {
  const reload = () => get().load();

  const mutate: LibraryCtx['mutate'] = async (change, call) => {
    const before = get();
    const snapshot = {
      tracks: before.tracks,
      order: before.order,
      playlists: before.playlists,
      folders: before.folders,
    };
    set(change(before));
    try {
      await call();
      await persist(get());
    } catch (err) {
      set(snapshot);
      reportError(err, reload);
      throw err;
    }
  };

  const isExtra = (id: string) => {
    const track = get().tracks[id];
    return !!track && isOnlyOnDevice(track, homeKind());
  };

  return {
    get,
    set,
    mutate,
    reload,
    isExtra,
    replacePlaylist: (pl) =>
      set({ playlists: get().playlists.map((p) => (p.id === pl.id ? pl : p)) }),
    storeFor: (id) => (isExtra(id) ? extrasStore : getHome()),
    forPlaylist(trackIds, silent = false) {
      const allowed = trackIds.filter((id) => !isExtra(id));
      const dropped = new Set(trackIds.filter(isExtra)).size;
      if (dropped && !silent) toast(t('local.notInPlaylists', { count: dropped }));
      return { allowed, nothingLeft: dropped > 0 && allowed.length === 0 };
    },
  };
}

/** Home of the latest load asked for. */
let requestedHome: ReturnType<typeof homeKind>;
/** Home the songs in memory belong to. */
let dataHome: ReturnType<typeof homeKind>;
/** Goes up on every load: an older one still in flight is dropped. */
let latestLoad = 0;

interface Load {
  home: ReturnType<typeof homeKind>;
  key: string;
  /** True when this load must not touch anything: a newer one or another home took over. */
  stale(): boolean;
}

function startLoad({ set }: LibraryCtx): Load {
  const run = ++latestLoad;
  const home = homeKind();
  requestedHome = home;
  return {
    home,
    key: cacheKey(),
    stale() {
      if (run !== latestLoad) return true;
      if (homeKind() === home) return false;
      set({ loading: false });
      return true;
    },
  };
}

/**
 * The lists of another home leave at once. Its songs stay until the new ones replace them in one
 * step: the player forgets every song that disappears, even one the new home also has.
 */
function hidePreviousHome({ set }: LibraryCtx, home: Load['home']) {
  if (dataHome === undefined || dataHome === home) return;
  set({ loaded: false, order: [], playlists: [], folders: [] });
}

/** The new home could not give anything: the songs of the previous one must go. */
function dropPreviousHome({ set }: LibraryCtx, home: Load['home']) {
  if (dataHome === undefined || dataHome === home) return;
  dataHome = home;
  set({ loaded: false, tracks: {}, order: [], playlists: [], folders: [] });
}

/** False when the load went stale meanwhile. */
async function apply(
  { set, get }: LibraryCtx,
  load: Load,
  library: CachedLibrary['library'],
): Promise<boolean> {
  const next = await fromSnapshotWithExtras(library);
  if (load.stale()) return false;
  dataHome = load.home;
  set({ ...reconcileLibrary(get(), next), loaded: true });
  return true;
}

/** Local copy first (instant start, works offline), then revalidate with the home. */
async function loadLibrary(ctx: LibraryCtx) {
  const { set, get } = ctx;
  if (get().loading && requestedHome === homeKind()) return;
  const load = startLoad(ctx);
  set({ loading: true, error: null });
  hidePreviousHome(ctx, load.home);
  const cached = await kvGet<CachedLibrary>(load.key);
  if (load.stale()) return;
  if (cached && !get().loaded && !(await apply(ctx, load, cached.library))) return;
  try {
    const fresh = await withTimeout(getHome().load(cached?.etag || undefined), LOAD_TIMEOUT_MS);
    if (load.stale()) return;
    if (fresh) {
      const { etag, ...library } = fresh;
      if (!(await apply(ctx, load, library))) return;
      if (cached?.etag !== etag || !sameData(cached.library, library)) {
        await kvSet(load.key, { etag, library, savedAt: Date.now() } satisfies CachedLibrary);
        if (load.stale()) return;
      }
    }
    dropPreviousHome(ctx, load.home);
    set({ loading: false, loaded: true });
  } catch (err) {
    if (load.stale()) return;
    if (isTimeout(err)) useConnectivity.getState().reportTrouble();
    dropPreviousHome(ctx, load.home);
    set({
      loading: false,
      loaded: get().loaded || !!cached,
      error: cached ? null : err instanceof Error ? err.message : 'error',
    });
  }
}

export const useLibrary = create<LibraryState>((set, get) => {
  const ctx = createContext(set, get);
  return {
    loaded: false,
    loading: false,
    error: null,
    tracks: {},
    order: [],
    playlists: [],
    folders: [],
    load: () => loadLibrary(ctx),
    ...createTrackActions(ctx),
    ...createPlaylistActions(ctx),
    ...createFolderActions(ctx),
  };
});

/** Ordered tracks of the library (newest first), memoised per state change. */
export function useAllTracks(): LocalTrack[] {
  const order = useLibrary((s) => s.order);
  const tracks = useLibrary((s) => s.tracks);
  return useMemo(
    () => order.map((id) => tracks[id]).filter((tr): tr is LocalTrack => !!tr),
    [order, tracks],
  );
}

/** Songs that only live in playlists taken out of the main library. */
export function useHiddenTrackIds(): Set<string> {
  const playlists = useLibrary((s) => s.playlists);
  const tracks = useLibrary((s) => s.tracks);
  return useMemo(
    () => hiddenTrackIds(playlists, (id) => tracks[id]?.likedAt != null),
    [playlists, tracks],
  );
}

/** Like {@link useAllTracks}, without podcasts or hidden songs. */
export function useMainLibraryTracks(): LocalTrack[] {
  const order = useLibrary((s) => s.order);
  const tracks = useLibrary((s) => s.tracks);
  const playlists = useLibrary((s) => s.playlists);
  return useMemo(
    () => mainLibraryIds(order, tracks, playlists).map((id) => tracks[id]!),
    [order, tracks, playlists],
  );
}
