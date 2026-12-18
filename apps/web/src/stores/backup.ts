import { create } from 'zustand';
import { backupFileName, buildBackup, parseBackup, serializeBackup } from '../backup/format';
import {
  mergePending,
  pendingFromPlan,
  remainingLikes,
  shouldAutoStart,
  type PendingRestore,
} from '../backup/pending';
import { buildRestorePlan } from '../backup/restorePlan';
import {
  BACKUP_MIME,
  type BackupParseError,
  type PendingSong,
  type RestorePlan,
} from '../backup/types';
import { findInLibrary } from '../downloads/imports';
import { deliverTextFile, type DeliveredFile } from '../export/deliver';
import { isOnWifi } from '../lib/power';
import { isNative } from '../native/platform';
import { kvGet, kvSet } from '../offline/db';
import { useDownloads } from './downloads';
import { useLibrary } from './library';
import { useRadio } from './radio';
import { getHome } from './setup';

export type { PendingRestore } from '../backup/pending';

export type RestoreWhen = 'now' | 'later' | 'wifi';
export type BackupError =
  BackupParseError | 'read_failed' | 'save_failed' | 'save_too_big' | 'apply_failed';

export interface RestoreResult {
  added: number;
  playlistsNew: number;
  playlistsMerged: number;
  stationsNew: number;
  likes: number;
  queued: number;
  lost: number;
  /** Web only: songs that need the Android app. */
  needsPhone: number;
}

interface BackupState {
  saving: boolean;
  applying: boolean;
  preview: { plan: RestorePlan; fileName: string } | null;
  pending: PendingRestore | null;
  error: BackupError | null;
  init(): Promise<void>;
  save(): Promise<DeliveredFile | null>;
  open(file: File): Promise<boolean>;
  apply(when: RestoreWhen): Promise<RestoreResult | null>;
  downloadPending(): Promise<number>;
  setPendingMode(mode: 'later' | 'wifi'): Promise<void>;
  forgetPending(): Promise<void>;
  closePreview(): void;
  clearError(): void;
}

const PENDING_KEY = 'backup-pending';
const normalize = (name: string) => name.trim().toLowerCase();

async function savePending(pending: PendingRestore | null): Promise<void> {
  await kvSet(PENDING_KEY, pending);
}

async function applyFolders(plan: RestorePlan): Promise<void> {
  const lib = useLibrary.getState();
  for (const name of plan.folders) await lib.createFolder(name);
}

function folderIdByName(name: string | null): string | null {
  if (!name) return null;
  const found = useLibrary.getState().folders.find((f) => normalize(f.name) === normalize(name));
  return found?.id ?? null;
}

/** Playlists with the same name (in the copy) are joined into one. */
async function applyPlaylists(plan: RestorePlan): Promise<void> {
  const ids = new Map<string, string>();
  for (const entry of plan.playlists) {
    const key = normalize(entry.name);
    const lib = useLibrary.getState();
    const known = entry.existingId ?? ids.get(key);
    if (known) {
      if (entry.addTrackIds.length) await lib.addToPlaylist(known, entry.addTrackIds, true);
      continue;
    }
    const created = await lib.createPlaylist(entry.name, entry.addTrackIds);
    if (!created) continue;
    ids.set(key, created.id);
    const folderId = folderIdByName(entry.folder);
    if (folderId) await lib.movePlaylist(created.id, folderId);
    if (entry.hidden) await lib.setPlaylistHidden(created.id, true);
  }
}

async function applyStations(plan: RestorePlan): Promise<void> {
  for (const station of plan.stations) await getHome().saveStation({ ...station });
  if (plan.stations.length) await useRadio.getState().load();
}

async function applyLibraryPart(plan: RestorePlan): Promise<void> {
  await applyFolders(plan);
  await applyPlaylists(plan);
  if (plan.likeTrackIds.length) await useLibrary.getState().likeMany(plan.likeTrackIds);
  await applyStations(plan);
}

async function applyPendingLikes(): Promise<void> {
  const current = useBackup.getState().pending;
  if (!current?.likes.length) return;
  const { apply, keep } = remainingLikes(current.likes, (id) => findInLibrary(id) !== undefined);
  if (!apply.length) return;
  const ids = apply.map((id) => findInLibrary(id)?.id).filter((id): id is string => !!id);
  await useLibrary.getState().likeMany(ids);
  const next = keep.length || current.playlists.length || current.loose.length;
  const updated = next ? { ...current, likes: keep } : null;
  await savePending(updated);
  useBackup.setState({ pending: updated });
}

const asDownloads = (songs: PendingSong[]) =>
  songs.map((s) => ({ videoId: s.videoId, title: s.title, author: s.artist }));

async function queueAll(pending: PendingRestore): Promise<number> {
  const { enqueue } = useDownloads.getState();
  let queued = 0;
  for (const list of pending.playlists) {
    queued += await enqueue(asDownloads(list.items), {
      playlistName: list.name,
      playlistMode: 'merge',
      quiet: true,
    });
  }
  if (pending.loose.length) queued += await enqueue(asDownloads(pending.loose), { quiet: true });
  return queued;
}

function resultFor(plan: RestorePlan, queued: number, needsPhone: number): RestoreResult {
  const c = plan.counts;
  return {
    added: c.songsPresent,
    playlistsNew: c.playlistsNew,
    playlistsMerged: c.playlistsMerged,
    stationsNew: c.stationsNew,
    likes: c.likes,
    queued,
    lost: c.songsLost,
    needsPhone,
  };
}

async function fileToPlan(file: File): Promise<{ plan: RestorePlan } | { error: BackupError }> {
  let text: string;
  try {
    text = await file.text();
  } catch (err) {
    console.error('Could not read the backup file', err);
    return { error: 'read_failed' };
  }
  const parsed = parseBackup(text);
  if (!parsed.ok) return { error: parsed.reason };
  const { tracks, playlists, folders } = useLibrary.getState();
  const stations = useRadio.getState().stations;
  return {
    plan: buildRestorePlan(parsed.file, {
      tracks: Object.values(tracks),
      playlists,
      folders,
      stations,
    }),
  };
}

let started = false;
function watchEverything() {
  if (started) return;
  started = true;
  const tryAutoStart = () => {
    const { pending, downloadPending } = useBackup.getState();
    if (shouldAutoStart(pending, isOnWifi())) void downloadPending();
  };
  useLibrary.subscribe((state, prev) => {
    if (state.tracks !== prev.tracks) void applyPendingLikes();
  });
  const connection = (navigator as { connection?: EventTarget }).connection;
  connection?.addEventListener('change', tryAutoStart);
  window.addEventListener('online', tryAutoStart);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tryAutoStart();
  });
  tryAutoStart();
}

export const useBackup = create<BackupState>((set, get) => ({
  saving: false,
  applying: false,
  preview: null,
  pending: null,
  error: null,

  async init() {
    if (!get().pending) set({ pending: (await kvGet<PendingRestore>(PENDING_KEY)) ?? null });
    watchEverything();
  },

  async save() {
    set({ saving: true, error: null });
    try {
      if (!useRadio.getState().loaded) await useRadio.getState().load();
      const lib = useLibrary.getState();
      const now = Date.now();
      const file = buildBackup({
        tracks: Object.values(lib.tracks),
        playlists: lib.playlists,
        folders: lib.folders,
        stations: useRadio.getState().stations,
        now,
      });
      return await deliverTextFile({
        fileName: backupFileName(new Date(now)),
        mimeType: BACKUP_MIME,
        text: serializeBackup(file),
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'too_big') {
        set({ error: 'save_too_big' });
        return null;
      }
      console.error('Could not save the backup', err);
      set({ error: 'save_failed' });
      return null;
    } finally {
      set({ saving: false });
    }
  },

  async open(file) {
    set({ error: null });
    if (!useRadio.getState().loaded) await useRadio.getState().load();
    const result = await fileToPlan(file);
    if ('error' in result) {
      set({ error: result.error });
      return false;
    }
    set({ preview: { plan: result.plan, fileName: file.name } });
    return true;
  },

  async apply(when) {
    const preview = get().preview;
    if (!preview) return null;
    const { plan } = preview;
    set({ applying: true, error: null });
    try {
      await applyLibraryPart(plan);
      const result = await finishRestore(plan, when);
      set({ preview: null });
      return result;
    } catch (err) {
      console.error('Could not restore the backup', err);
      set({ error: 'apply_failed' });
      return null;
    } finally {
      set({ applying: false });
    }
  },

  async downloadPending() {
    const pending = get().pending;
    if (!pending) return 0;
    const queued = await queueAll(pending);
    const rest = pending.likes.length ? { ...pending, playlists: [], loose: [] } : null;
    await savePending(rest);
    set({ pending: rest });
    return queued;
  },

  async setPendingMode(mode) {
    const pending = get().pending;
    if (!pending) return;
    const next = { ...pending, mode };
    await savePending(next);
    set({ pending: next });
    if (shouldAutoStart(next, isOnWifi())) await get().downloadPending();
  },

  async forgetPending() {
    await savePending(null);
    set({ pending: null });
  },

  closePreview: () => set({ preview: null }),
  clearError: () => set({ error: null }),
}));

async function finishRestore(plan: RestorePlan, when: RestoreWhen): Promise<RestoreResult> {
  const waiting = plan.pending.length > 0;
  if (!waiting) return resultFor(plan, 0, 0);
  if (!isNative) return resultFor(plan, 0, plan.pending.length);
  const mode = when === 'now' ? 'later' : when;
  const pending = mergePending(useBackup.getState().pending, pendingFromPlan(plan, mode));
  await savePending(pending);
  useBackup.setState({ pending });
  if (when !== 'now') return resultFor(plan, 0, 0);
  const queued = await useBackup.getState().downloadPending();
  return resultFor(plan, queued, 0);
}
