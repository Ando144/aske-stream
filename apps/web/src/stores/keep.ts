import { LIMITS } from '@aske/shared';
import { create } from 'zustand';
import { t } from '../i18n';
import { savedCopyOf } from '../lib/savedCopy';
import { loadValue, savePref } from '../lib/storage';
import { keepStatusOf, type KeepStatus } from '../similar/keepStatus';
import { SUGGESTION_PREFIX, isSuggestionId, suggestionIdFor } from '../similar/types';
import { isOnlyOnDevice } from '../storage/localExtras';
import { useDownloads } from './downloads';
import { useLibrary } from './library';
import { useSetup } from './setup';
import { useSimilar } from './similar';
import { toast } from './ui';

/**
 * The bookmark of a suggested song: saves it and asks which playlist it goes to. A playlist
 * chosen before the download ends is written down here and filled in later, even after a restart.
 */

const PENDING_KEY = 'keep-pending-v1';
const PENDING_MAX_AGE_MS = 30 * 24 * 3600 * 1000;

export interface PendingAdd {
  videoId: string;
  playlistId: string;
  at: number;
}

interface KeepState {
  sheet: { suggestionId: string } | null;
  /** By videoId, while keep() runs. */
  sending: Record<string, true>;
  pending: PendingAdd[];
  init(): void;
  /** Bookmark: saves if needed and opens the sheet at once. */
  open(suggestionId: string): void;
  close(): void;
  /** Adds now if saved; otherwise when its download ends. */
  addTo(suggestionId: string, playlistId: string): Promise<void>;
  createAndAdd(suggestionId: string, name: string): Promise<void>;
}

const videoIdOf = (suggestionId: string) => suggestionId.slice(SUGGESTION_PREFIX.length);

const copyOf = (suggestionId: string) => savedCopyOf(suggestionId, useLibrary.getState().tracks);

const statusOf = (suggestionId: string): KeepStatus =>
  keepStatusOf({
    videoId: videoIdOf(suggestionId),
    saved: !!copyOf(suggestionId),
    sending: !!useKeep.getState().sending[videoIdOf(suggestionId)],
    jobs: useDownloads.getState().jobs,
  });

function setPending(pending: PendingAdd[]) {
  savePref(PENDING_KEY, pending);
  useKeep.setState({ pending });
}

const dropPending = (gone: PendingAdd) =>
  setPending(
    useKeep
      .getState()
      .pending.filter((p) => p.videoId !== gone.videoId || p.playlistId !== gone.playlistId),
  );

function setSending(videoId: string, sending: boolean) {
  const next = { ...useKeep.getState().sending };
  if (sending) next[videoId] = true;
  else delete next[videoId];
  useKeep.setState({ sending: next });
}

/** Songs saved in this session: their download failing is worth one notice. */
const watched = new Map<string, string>();

const notifyFailed = (title: string) => toast(t('similar.keepFailed', { title }), 'error');

function watchFailures() {
  useDownloads.subscribe(({ jobs }) => {
    for (const [videoId, title] of watched) {
      const last = jobs.filter((j) => j.videoId === videoId).at(-1);
      if (last?.status !== 'error') continue;
      watched.delete(videoId);
      notifyFailed(title);
    }
  });
}

async function save(suggestionId: string) {
  const videoId = videoIdOf(suggestionId);
  const title = useSimilar.getState().tracks[suggestionId]?.title ?? '';
  setPending(useKeep.getState().pending.filter((p) => p.videoId !== videoId));
  watched.set(videoId, title);
  setSending(videoId, true);
  try {
    const known = await useSimilar.getState().keep(suggestionId);
    if (!known && useKeep.getState().sheet?.suggestionId === suggestionId) {
      useKeep.getState().close();
    }
  } catch (err) {
    console.warn('Could not keep the suggestion', err);
    watched.delete(videoId);
    notifyFailed(title);
  } finally {
    setSending(videoId, false);
  }
}

/** Adds one written down song if it can be added now; drops it when it never will. */
async function applyPending(entry: PendingAdd) {
  const { loaded, tracks, playlists, addToPlaylist } = useLibrary.getState();
  if (!loaded) return;
  const playlist = playlists.find((p) => p.id === entry.playlistId);
  if (!playlist) return dropPending(entry);
  const copy = savedCopyOf(suggestionIdFor(entry.videoId), tracks);
  if (!copy) return;
  if (playlist.trackIds.includes(copy.id)) return dropPending(entry);
  const home = useSetup.getState().config?.home;
  const full = playlist.trackIds.length >= LIMITS.playlistMaxTracks;
  if (full || isOnlyOnDevice(copy, home)) {
    // Not silent: the library explains why it cannot go in.
    await addToPlaylist(playlist.id, [copy.id], false);
    return dropPending(entry);
  }
  if (!navigator.onLine && home !== 'device') return;
  await addToPlaylist(playlist.id, [copy.id], true);
  // It does not throw: only the playlist tells whether the song went in.
  const after = useLibrary.getState().playlists.find((p) => p.id === playlist.id);
  if (after?.trackIds.includes(copy.id)) dropPending(entry);
}

let flushing: Promise<void> = Promise.resolve();

/** One at a time, in the order they were chosen. */
function flushPending() {
  flushing = flushing
    .then(async () => {
      for (const entry of useKeep.getState().pending) await applyPending(entry);
    })
    .catch((err: unknown) => console.warn('Could not add the saved songs', err));
}

function watchLibrary() {
  useLibrary.subscribe((s, prev) => {
    if (s.tracks !== prev.tracks || s.playlists !== prev.playlists || s.loaded !== prev.loaded) {
      flushPending();
    }
  });
  window.addEventListener('online', flushPending);
}

/** A playlist chosen for a song still downloading is written down, once. */
function queuePending(videoId: string, playlistId: string) {
  const { pending } = useKeep.getState();
  if (pending.some((p) => p.videoId === videoId && p.playlistId === playlistId)) return;
  setPending([...pending, { videoId, playlistId, at: Date.now() }]);
}

async function addTo(suggestionId: string, playlistId: string): Promise<void> {
  const { sheet, close } = useKeep.getState();
  if (sheet?.suggestionId === suggestionId) close();
  const { playlists, addToPlaylist } = useLibrary.getState();
  const copy = copyOf(suggestionId);
  if (copy) return addToPlaylist(playlistId, [copy.id]);
  const playlist = playlists.find((p) => p.id === playlistId);
  if (!playlist) return;
  const max = LIMITS.playlistMaxTracks;
  if (playlist.trackIds.length >= max) {
    toast(t('toast.playlistFull', { max, name: playlist.name, free: 0 }));
    return;
  }
  queuePending(videoIdOf(suggestionId), playlistId);
  toast(t('similar.keepQueued', { name: playlist.name }));
}

let started = false;

export const useKeep = create<KeepState>((set, get) => ({
  sheet: null,
  sending: {},
  pending: [],

  init() {
    if (started) return;
    started = true;
    const oldest = Date.now() - PENDING_MAX_AGE_MS;
    setPending(loadValue<PendingAdd[]>(PENDING_KEY, []).filter((p) => p.at >= oldest));
    watchLibrary();
    watchFailures();
    flushPending();
  },

  open(suggestionId) {
    if (!isSuggestionId(suggestionId)) return;
    set({ sheet: { suggestionId } });
    if (statusOf(suggestionId) === 'none') void save(suggestionId);
  },

  close() {
    set({ sheet: null });
  },

  addTo,

  async createAndAdd(suggestionId, name) {
    get().close();
    const { createPlaylist } = useLibrary.getState();
    const copy = copyOf(suggestionId);
    if (copy) {
      await createPlaylist(name, [copy.id]);
      return;
    }
    const created = await createPlaylist(name);
    if (created) await get().addTo(suggestionId, created.id);
  },
}));

export function useKeepStatus(suggestionId: string | null): KeepStatus {
  const videoId = suggestionId && isSuggestionId(suggestionId) ? videoIdOf(suggestionId) : null;
  const saved = useLibrary((s) => !!savedCopyOf(suggestionId, s.tracks));
  const sending = useKeep((s) => !!videoId && !!s.sending[videoId]);
  return useDownloads((s) =>
    videoId ? keepStatusOf({ videoId, saved, sending, jobs: s.jobs }) : 'none',
  );
}
