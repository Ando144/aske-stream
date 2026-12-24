import { create } from 'zustand';
import { t } from '../i18n';
import { loadPref, savePref } from '../lib/storage';
import {
  clearAllAudio,
  deleteAudio,
  downloadAudio,
  listCachedAudio,
  storeAudio,
} from '../offline/audioCache';
import { getDb } from '../offline/db';
import { driveAudio } from '../storage/drive/home';
import { planRotation, selectSwapOut, type OfflineEntry } from '../offline/planner';
import { hiddenTrackIds } from '../lib/mainLibrary';
import type { LocalTrack } from '../storage/types';
import { useLibrary } from './library';
import { toast } from './ui';

export interface OfflineSettings {
  quotaMinutes: number;
  rotateAfterHours: number;
  autoFill: boolean;
  allowCellular: boolean;
}

export const QUOTA_OPTIONS = [30, 60, 120, 180, 300, 600, 1200];
export const ROTATE_OPTIONS = [6, 12, 24, 48, 72, 168];
const DEFAULTS: OfflineSettings = {
  quotaMinutes: 120,
  rotateAfterHours: 24,
  autoFill: true,
  allowCellular: false,
};
/** A song rotated out is not picked again for a week (unless the library is tiny). */
const COOLDOWN_MS = 7 * 24 * 3600 * 1000;
/** Fraction of a song that counts as "listened". */
export const LISTENED_THRESHOLD = 0.8;

interface OfflineState {
  ready: boolean;
  entries: Record<string, OfflineEntry>;
  downloading: Record<string, true>;
  running: boolean;
  lastRunAt: number | null;
  settings: OfflineSettings;
  storageBytes: number | null;
  persisted: boolean | null;

  init: () => Promise<void>;
  run: () => Promise<void>;
  scheduleRun: (delayMs?: number) => void;
  pin: (trackIds: string[]) => Promise<void>;
  /** Keeps a song this phone already has the file of (no second download). */
  adopt: (trackId: string, blob: Blob, durationMs: number) => Promise<void>;
  unpin: (trackId: string) => Promise<void>;
  /** Saves a cloud song for a mix; true if its audio is on the phone at the end. Never rejects. */
  downloadForMix: (trackId: string) => Promise<boolean>;
  /** 'auto' → 'mix' for the ids in `keep`; 'mix' → 'auto' for the others. 'pinned' never changes. */
  syncMixSongs: (keep: ReadonlySet<string>) => Promise<void>;
  /** Stops the songs being saved only for a mix. */
  cancelMixDownloads: () => void;
  markListened: (trackId: string) => Promise<void>;
  updateSettings: (patch: Partial<OfflineSettings>) => void;
  clearAuto: () => Promise<void>;
  refreshStorage: () => Promise<void>;
  /** Deletes the offline audio of these songs, including what is being saved right now. */
  forgetTracks: (shouldForget: (trackId: string) => boolean) => Promise<void>;
}

/** Tracks the player must keep (current + next), registered by the player store. */
let protectedProvider: () => Set<string> = () => new Set();
export function setProtectedProvider(fn: () => Set<string>) {
  protectedProvider = fn;
}

function onCellular(): boolean {
  const conn = (navigator as Navigator & { connection?: { type?: string } }).connection;
  return conn?.type === 'cellular';
}

async function requestPersistence(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

/**
 * Only cloud songs rotate: songs stored on the device are always available offline.
 * Songs that live only in hidden playlists stay out, unless the user pinned them by hand or a mix
 * is holding them.
 */
export function rotationCandidates(
  lib: Pick<ReturnType<typeof useLibrary.getState>, 'order' | 'tracks' | 'playlists'>,
  entries: Record<string, OfflineEntry>,
): { id: string; durationMs: number }[] {
  const hidden = hiddenTrackIds(lib.playlists, (id) => lib.tracks[id]?.likedAt != null);
  return lib.order
    .map((id) => lib.tracks[id])
    .filter(
      (tr) =>
        !!tr &&
        !!(tr.locations.cloudflare || tr.locations.drive) &&
        !tr.locations.device &&
        tr.kind !== 'podcast' &&
        (!hidden.has(tr.id) || (!!entries[tr.id] && entries[tr.id]!.mode !== 'auto')),
    )
    .map((tr) => ({ id: tr!.id, durationMs: tr!.durationMs }));
}

/** The strongest mode wins when a song is asked for again while it downloads. */
const MODE_RANK: Record<OfflineEntry['mode'], number> = { auto: 0, mix: 1, pinned: 2 };

interface Download {
  startedAs: OfflineEntry['mode'];
  mode: OfflineEntry['mode'];
  mark: number;
  abort: AbortController;
  done?: Promise<OfflineEntry | null>;
}

let runTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * One filter per `forgetTracks` call. Work that waits on something notes the length first, so it
 * can tell whether its song was forgotten meanwhile and must not be saved again.
 */
const forgets: ((trackId: string) => boolean)[] = [];
const forgottenSince = (mark: number, trackId: string) =>
  forgets.slice(mark).some((shouldForget) => shouldForget(trackId));

export const useOffline = create<OfflineState>((set, get) => {
  /** Returns false, leaving nothing behind, if the song was forgotten since `mark`. */
  async function putEntry(entry: OfflineEntry, mark = forgets.length): Promise<boolean> {
    const db = await getDb();
    if (!forgottenSince(mark, entry.trackId)) await db.put('offline', entry);
    if (forgottenSince(mark, entry.trackId)) {
      await deleteAudio(entry.trackId);
      await db.delete('offline', entry.trackId);
      return false;
    }
    set({ entries: { ...get().entries, [entry.trackId]: entry } });
    return true;
  }

  async function removeEntry(trackId: string, rotated: boolean) {
    const db = await getDb();
    await deleteAudio(trackId);
    await db.delete('offline', trackId);
    if (rotated) await db.put('evicted', { trackId, evictedAt: Date.now() });
    const { [trackId]: _gone, ...entries } = get().entries;
    set({ entries });
  }

  const downloads = new Map<string, Download>();

  async function fetchAudio(track: LocalTrack, signal: AbortSignal): Promise<number> {
    const { cloudflare, drive } = track.locations;
    if (cloudflare) return downloadAudio(track.id, cloudflare, track.hasCover, signal);
    if (drive) return storeAudio(track.id, await driveAudio(drive, signal));
    throw new Error('Not stored in the cloud');
  }

  async function fetchAndSave(track: LocalTrack, job: Download): Promise<OfflineEntry | null> {
    const trackId = track.id;
    set({ downloading: { ...get().downloading, [trackId]: true } });
    try {
      const sizeBytes = await fetchAudio(track, job.abort.signal);
      // Pinned meanwhile by someone else (`adopt`) is not undone.
      const mode = () => (get().entries[trackId]?.mode === 'pinned' ? 'pinned' : job.mode);
      let entry: OfflineEntry = {
        trackId,
        mode: mode(),
        durationMs: track.durationMs,
        sizeBytes,
        downloadedAt: Date.now(),
        listenedAt: null,
      };
      if (!(await putEntry(entry, job.mark))) return null;
      // Asked for with a stronger mode while it was being saved.
      while (entry.mode !== mode()) {
        entry = { ...entry, mode: mode() };
        if (!(await putEntry(entry, job.mark))) return null;
      }
      return entry;
    } finally {
      // Right after the last look at the mode: a later request starts over from the entry.
      if (downloads.get(trackId) === job) downloads.delete(trackId);
      const { [trackId]: _done, ...downloading } = get().downloading;
      set({ downloading });
    }
  }

  /** One download per song: asking again joins it, and may raise the mode it is saved with. */
  async function download(
    trackId: string,
    mode: OfflineEntry['mode'],
  ): Promise<OfflineEntry | null> {
    const running = downloads.get(trackId);
    if (running?.done && !forgottenSince(running.mark, trackId)) {
      if (MODE_RANK[mode] > MODE_RANK[running.mode]) running.mode = mode;
      return running.done;
    }
    const track = useLibrary.getState().tracks[trackId];
    if (!track) return null;
    const job: Download = {
      startedAs: mode,
      mode,
      mark: forgets.length,
      abort: new AbortController(),
    };
    downloads.set(trackId, job);
    job.done = fetchAndSave(track, job);
    return job.done;
  }

  return {
    ready: false,
    entries: {},
    downloading: {},
    running: false,
    lastRunAt: null,
    settings: loadPref('offline-settings', DEFAULTS),
    storageBytes: null,
    persisted: null,

    /** Loads entries and drops any whose audio the browser evicted behind our back. */
    async init() {
      const mark = forgets.length;
      const db = await getDb();
      const stored = await db.getAll('offline');
      const cached = await listCachedAudio();
      const entries: Record<string, OfflineEntry> = {};
      for (const e of stored) {
        if (cached.has(e.trackId)) entries[e.trackId] = e;
        else await db.delete('offline', e.trackId);
      }
      const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
      for (const id of Object.keys(entries)) if (forgottenSince(mark, id)) delete entries[id];
      set({
        entries,
        ready: true,
        persisted,
        lastRunAt: loadPref<{ at: number | null }>('offline-last-run', { at: null }).at,
      });
      void get().refreshStorage();
    },

    scheduleRun(delayMs = 1500) {
      clearTimeout(runTimer);
      runTimer = setTimeout(() => void get().run(), delayMs);
    },

    /** One rotation pass: plan → delete → download → swap out expired songs. */
    async run() {
      const lib = useLibrary.getState();
      if (get().running || !get().ready || !lib.loaded) return;
      set({ running: true });
      const mark = forgets.length;
      const stale = () => forgets.length !== mark;
      try {
        const db = await getDb();
        const { settings } = get();
        const now = Date.now();
        const evictedRows = await db.getAll('evicted');
        for (const row of evictedRows) {
          if (now - row.evictedAt > COOLDOWN_MS * 2) await db.delete('evicted', row.trackId);
        }
        if (stale()) return;
        const tracks = rotationCandidates(lib, get().entries);

        const plan = planRotation({
          entries: Object.values(get().entries),
          tracks,
          quotaMs: settings.quotaMinutes * 60_000,
          rotateAfterMs: settings.rotateAfterHours * 3_600_000,
          autoFill: settings.autoFill,
          now,
          recentlyEvicted: new Map(evictedRows.map((r) => [r.trackId, r.evictedAt])),
          cooldownMs: COOLDOWN_MS,
          protectedIds: protectedProvider(),
        });

        for (const id of plan.removeNow) {
          await removeEntry(id, get().entries[id]?.mode === 'auto');
        }

        let downloadedMs = 0;
        const mayDownload = navigator.onLine && (settings.allowCellular || !onCellular());
        if (mayDownload && plan.download.length) {
          await requestPersistence();
          for (const id of plan.download) {
            if (!navigator.onLine || stale()) break;
            // A mix may have saved it since the plan was made.
            if (get().entries[id]) continue;
            try {
              const entry = await download(id, 'auto');
              if (entry) downloadedMs += entry.durationMs;
            } catch {
              if (!navigator.onLine) break;
            }
          }
        }

        if (stale()) return;
        const durations = new Map(
          Object.values(get().entries).map((e) => [e.trackId, e.durationMs]),
        );
        for (const id of selectSwapOut(plan.swapOut, durations, downloadedMs)) {
          await removeEntry(id, true);
        }

        savePref('offline-last-run', { at: Date.now() });
        set({ lastRunAt: Date.now() });
      } catch (err) {
        console.error('Offline rotation failed', err);
      } finally {
        set({ running: false });
        void get().refreshStorage();
      }
    },

    async pin(trackIds) {
      const persisted = await requestPersistence();
      if (persisted !== null) set({ persisted });
      const todo = trackIds.filter((id) => get().entries[id]?.mode !== 'pinned');
      if (!todo.length) return;
      if (!navigator.onLine && todo.some((id) => !get().entries[id])) {
        toast(t('toast.offline'), 'error');
        return;
      }
      if (todo.length > 1) toast(t('toast.downloading', { count: todo.length }));
      let failed = 0;
      for (const id of todo) {
        const existing = get().entries[id];
        try {
          if (existing) await putEntry({ ...existing, mode: 'pinned' });
          else await download(id, 'pinned');
        } catch {
          failed++;
        }
      }
      toast(failed ? t('toast.downloadFailed') : t('toast.downloaded'), failed ? 'error' : 'info');
      void get().refreshStorage();
    },

    async adopt(trackId, blob, durationMs) {
      const mark = forgets.length;
      const sizeBytes = await storeAudio(trackId, blob);
      const entry: OfflineEntry = {
        trackId,
        mode: 'pinned',
        durationMs,
        sizeBytes,
        downloadedAt: Date.now(),
        listenedAt: null,
      };
      await putEntry(entry, mark);
      void get().refreshStorage();
    },

    async unpin(trackId) {
      if (!get().entries[trackId]) return;
      await removeEntry(trackId, false);
      toast(t('toast.downloadRemoved'));
      void get().refreshStorage();
      get().scheduleRun(4000);
    },

    async downloadForMix(trackId) {
      if (get().entries[trackId] || useLibrary.getState().tracks[trackId]?.locations.device) {
        return true;
      }
      try {
        const saved = !!(await download(trackId, 'mix'));
        void get().refreshStorage();
        return saved;
      } catch (err) {
        console.warn('Could not save a song for a mix', err);
        return false;
      }
    },

    async syncMixSongs(keep) {
      const mark = forgets.length;
      for (const id of Object.keys(get().entries)) {
        const entry = get().entries[id];
        if (!entry || entry.mode === 'pinned') continue;
        const mode = keep.has(id) ? 'mix' : 'auto';
        if (entry.mode !== mode) await putEntry({ ...entry, mode }, mark);
      }
    },

    cancelMixDownloads() {
      for (const job of downloads.values()) {
        if (job.startedAs === 'mix' && job.mode === 'mix') job.abort.abort();
      }
    },

    async markListened(trackId) {
      const entry = get().entries[trackId];
      if (entry && entry.listenedAt === null) await putEntry({ ...entry, listenedAt: Date.now() });
    },

    updateSettings(patch) {
      const settings = { ...get().settings, ...patch };
      savePref('offline-settings', settings);
      set({ settings });
      get().scheduleRun(800);
    },

    async clearAuto() {
      const autos = Object.values(get().entries).filter((e) => e.mode === 'auto');
      const keep = protectedProvider();
      for (const e of autos) if (!keep.has(e.trackId)) await removeEntry(e.trackId, true);
      if (!Object.keys(get().entries).length) await clearAllAudio();
      void get().refreshStorage();
    },

    async forgetTracks(shouldForget) {
      clearTimeout(runTimer);
      forgets.push(shouldForget);
      const db = await getDb();
      // What is really there, even if `init()` has not run.
      const saved = new Set([
        ...(await listCachedAudio()),
        ...(await db.getAllKeys('offline')),
        ...Object.keys(get().entries),
      ]);
      const results = await Promise.allSettled(
        [...saved].filter(shouldForget).map((id) => removeEntry(id, false)),
      );
      void get().refreshStorage();
      const failed = results.find((r) => r.status === 'rejected');
      if (failed) throw failed.reason;
    },

    async refreshStorage() {
      if (!navigator.storage?.estimate) return;
      const { usage } = await navigator.storage.estimate();
      set({ storageBytes: usage ?? null });
    },
  };
});
