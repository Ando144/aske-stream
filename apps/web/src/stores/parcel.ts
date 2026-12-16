import { create } from 'zustand';
import {
  HUB_LIMITS,
  isVideoId,
  parseParcelInput,
  type CreatedParcel,
  type ClaimedParcel,
  type HubSong,
} from '@aske/shared/hub';
import { sanitizeSkippedKeys } from '@aske/shared/spotify/text';
import type { ParcelPlaylist, SourcePlaylist } from '@aske/shared/spotify/types';
import type { Playlist } from '@aske/shared';
import type { SearchResult } from '@aske/shared/youtube';
import {
  cancelParcel,
  claimParcel,
  createParcel,
  createSpotifyParcel,
  getParcelStatus,
  HubError,
} from '../hub/client';
import { hubErrorText } from '../hub/errors';
import { t, type MessageKey } from '../i18n';
import { parcelEn } from '../i18n/parcel';
import type { LocalTrack } from '../storage/types';
import { useDownloads } from './downloads';
import { useLibrary } from './library';
import { useSpotifyImport } from './spotifyImport';
import { toast } from './ui';

export type ParcelPhase = 'waiting' | 'received' | 'expired';
export interface ActiveParcel extends CreatedParcel {
  phase: ParcelPhase;
  /** What is inside, kept only here so the sender can check it next to the QR. */
  songs: HubSong[];
  name?: string;
  kind?: 'spotify';
  playlists?: SourcePlaylist[];
  /** A phone with an app too old for this parcel tried to take it. */
  outdatedClaim?: boolean;
}
export type ReceiveOutcome = 'ok' | 'spotify' | 'invalid' | 'error';
export type SpotifySendProblem = 'too_big' | 'not_ready' | 'other';
interface PlaylistMeta {
  name: string;
  unavailable: number;
}

interface ParcelState {
  /** Computer: songs picked so far (memory only). */
  basket: HubSong[];
  /** Parcel already created and shown with its QR. */
  current: ActiveParcel | null;
  busy: boolean;
  /** Code that arrived through a #send= link. */
  pendingCode: string | null;
  /** Why the last Spotify parcel could not be created, so the screen can offer a way out. */
  spotifyProblem: SpotifySendProblem | null;
  add: (song: HubSong) => boolean;
  remove: (videoId: string) => void;
  clear: () => void;
  create: () => Promise<boolean>;
  sendTracks: (trackIds: readonly string[]) => Promise<boolean>;
  sendPlaylist: (playlist: {
    name: string;
    songs: HubSong[];
    unavailable: number;
  }) => Promise<boolean>;
  sendPlaylists: (playlistIds: readonly string[]) => Promise<boolean>;
  sendSpotify: (playlists: SourcePlaylist[], skippedKeys?: string[]) => Promise<boolean>;
  poll: () => Promise<void>;
  cancel: () => Promise<void>;
  dismiss: () => void;
  setPendingCode: (code: string | null) => void;
  receive: (input: string) => Promise<ReceiveOutcome>;
}

export function songFromResult(r: Pick<SearchResult, 'id' | 'title' | 'author'>): HubSong {
  return { videoId: r.id, title: r.title, artist: r.author };
}

/** Sendable (YouTube) songs without duplicates, in order; skipped = not sendable. */
export function songsFromTracks(tracks: readonly LocalTrack[]): {
  songs: HubSong[];
  skipped: number;
} {
  const songs: HubSong[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const tr of tracks) {
    const ref = tr.sourceRef;
    if (tr.source !== 'youtube' || !ref || !isVideoId(ref)) {
      skipped++;
      continue;
    }
    if (seen.has(ref)) continue;
    seen.add(ref);
    songs.push({ videoId: ref, title: tr.title, artist: tr.artist, durationMs: tr.durationMs });
  }
  return { songs, skipped };
}

/** Song ids of the given playlists, in the order of `ids`, without repeats. */
export function trackIdsOfPlaylists(
  playlists: readonly Pick<Playlist, 'id' | 'trackIds'>[],
  ids: readonly string[],
): string[] {
  const out = new Set<string>();
  for (const id of ids) {
    for (const trackId of playlists.find((p) => p.id === id)?.trackIds ?? []) out.add(trackId);
  }
  return [...out];
}

export function phaseWhenMissing(expiresAt: number, now: number): ParcelPhase {
  return now < expiresAt ? 'received' : 'expired';
}

export function receivedMessage(
  queued: number,
  name: string,
  unavailable: number,
  translate: (key: MessageKey, params?: Record<string, string | number>) => string,
): string {
  let base: string;
  if (queued === 0) base = translate('parcel.nothingNew');
  else if (name) base = translate('pick.gotPlaylist', { count: queued, name });
  else base = translate('parcel.gotSongs', { count: queued });
  if (unavailable > 0) base += ' ' + translate('pick.unavailableSummary', { count: unavailable });
  return base;
}

export function parcelErrorText(err: unknown): string {
  if (err instanceof HubError) {
    const key = `parcel.err.${err.code}`;
    if (key in parcelEn) return t(key as MessageKey);
  }
  return hubErrorText(err);
}

function spotifyProblemOf(err: unknown): SpotifySendProblem {
  if (!(err instanceof HubError)) return 'other';
  if (err.code === 'too_many_songs' || err.status === 413) return 'too_big';
  // A Hub from before this feature rejects the new body or does not know the route.
  if (err.code === 'unavailable' || err.status === 400 || err.status === 404) return 'not_ready';
  return 'other';
}

function spotifyProblemText(problem: SpotifySendProblem, err: unknown): string {
  if (problem === 'too_big') return t('spSend.err.tooBig');
  if (problem === 'not_ready') return t('spSend.err.notReady');
  return parcelErrorText(err);
}

type SetParcel = (partial: Partial<ParcelState>) => void;

/** The unchecked songs belong to the whole link, so one copy of their keys is enough. */
function withSkippedKeys(playlists: SourcePlaylist[], keys: readonly string[]): ParcelPlaylist[] {
  const skippedKeys = sanitizeSkippedKeys(keys);
  if (skippedKeys.length === 0) return playlists;
  return playlists.map((playlist, i) => (i === 0 ? { ...playlist, skippedKeys } : playlist));
}

async function sendSpotifyParcel(
  set: SetParcel,
  playlists: SourcePlaylist[],
  skippedKeys: readonly string[],
): Promise<boolean> {
  set({ busy: true, spotifyProblem: null });
  try {
    const created = await createSpotifyParcel(withSkippedKeys(playlists, skippedKeys));
    set({ current: { ...created, phase: 'waiting', songs: [], kind: 'spotify', playlists } });
    return true;
  } catch (err) {
    const spotifyProblem = spotifyProblemOf(err);
    set({ spotifyProblem });
    toast(spotifyProblemText(spotifyProblem, err), 'error');
    return false;
  } finally {
    set({ busy: false });
  }
}

async function receiveSongs({ songs, name, unavailable }: ClaimedParcel): Promise<ReceiveOutcome> {
  try {
    const items = songs.map((s) => ({ videoId: s.videoId, title: s.title, author: s.artist }));
    const queued = await useDownloads
      .getState()
      .enqueue(items, name ? { playlistName: name, playlistMode: 'new' } : {});
    toast(receivedMessage(queued, name ?? '', unavailable ?? 0, t));
    return 'ok';
  } catch (err) {
    // The parcel is already deleted from the Hub, so a retry with this code cannot work.
    console.error('Could not queue the received songs', err);
    toast(t('parcel.err.enqueueFailed'), 'error');
    return 'error';
  }
}

async function receiveSpotify(received: ParcelPlaylist[]): Promise<ReceiveOutcome> {
  try {
    const items = received.map(({ skippedKeys: _keys, ...playlist }) => ({
      playlist,
      maybeTruncated: false,
    }));
    const skippedKeys = sanitizeSkippedKeys(
      received.flatMap((p) => sanitizeSkippedKeys(p.skippedKeys)),
    );
    const { add } = useSpotifyImport.getState();
    await (skippedKeys.length ? add(items, { skippedKeys }) : add(items));
    return 'spotify';
  } catch (err) {
    console.error('Could not start the received Spotify import', err);
    toast(t('spSend.err.importFailed'), 'error');
    return 'error';
  }
}

export const useParcel = create<ParcelState>((set, get) => {
  const start = async (songs: HubSong[], meta?: PlaylistMeta): Promise<boolean> => {
    set({ busy: true });
    try {
      const created = await (meta ? createParcel(songs, meta) : createParcel(songs));
      set({ current: { ...created, phase: 'waiting', songs, name: meta?.name } });
      return true;
    } catch (err) {
      toast(parcelErrorText(err), 'error');
      return false;
    } finally {
      set({ busy: false });
    }
  };

  return {
    basket: [],
    current: null,
    busy: false,
    pendingCode: null,
    spotifyProblem: null,

    add(song) {
      const { basket } = get();
      if (basket.some((s) => s.videoId === song.videoId)) {
        toast(t('parcel.already'));
        return false;
      }
      if (basket.length >= HUB_LIMITS.parcelMaxSongs) {
        toast(t('parcel.full', { count: HUB_LIMITS.parcelMaxSongs }));
        return false;
      }
      set({ basket: [...basket, song] });
      toast(t('parcel.added'));
      return true;
    },

    remove(videoId) {
      set({ basket: get().basket.filter((s) => s.videoId !== videoId) });
    },

    clear() {
      set({ basket: [] });
    },

    async create() {
      const { basket, busy } = get();
      if (busy || basket.length === 0) return false;
      const ok = await start(basket);
      if (ok) set({ basket: [] });
      return ok;
    },

    async sendTracks(trackIds) {
      if (get().busy) return false;
      const byId = useLibrary.getState().tracks;
      const tracks = trackIds.map((id) => byId[id]).filter((tr): tr is LocalTrack => !!tr);
      const { songs, skipped } = songsFromTracks(tracks);
      if (songs.length === 0) {
        toast(t('parcel.noYoutube'), 'error');
        return false;
      }
      if (songs.length > HUB_LIMITS.parcelMaxSongs) {
        toast(t('parcel.full', { count: HUB_LIMITS.parcelMaxSongs }), 'error');
        return false;
      }
      if (skipped > 0) toast(t('parcel.skipped', { count: skipped }));
      return start(songs);
    },

    async sendPlaylist({ name, songs, unavailable }) {
      if (get().busy) return false;
      if (songs.length === 0) {
        toast(t('pick.noneSelected'), 'error');
        return false;
      }
      if (songs.length > HUB_LIMITS.parcelMaxSongs) {
        toast(t('parcel.full', { count: HUB_LIMITS.parcelMaxSongs }), 'error');
        return false;
      }
      return start(songs, { name, unavailable });
    },

    async sendPlaylists(playlistIds) {
      const { playlists, tracks } = useLibrary.getState();
      const chosen = playlistIds.filter((id) => playlists.some((p) => p.id === id));
      if (chosen.length === 0) return false;
      if (chosen.length > 1) return get().sendTracks(trackIdsOfPlaylists(playlists, chosen));
      const playlist = playlists.find((p) => p.id === chosen[0])!;
      const found = playlist.trackIds
        .map((id) => tracks[id])
        .filter((tr): tr is LocalTrack => !!tr);
      const { songs, skipped } = songsFromTracks(found);
      return get().sendPlaylist({ name: playlist.name, songs, unavailable: skipped });
    },

    async sendSpotify(playlists, skippedKeys = []) {
      if (get().busy || playlists.length === 0) return false;
      return sendSpotifyParcel(set, playlists, skippedKeys);
    },

    async poll() {
      const { current } = get();
      if (current?.phase !== 'waiting') return;
      const setPhase = (phase: ParcelPhase) => {
        if (get().current?.code === current.code) set({ current: { ...current, phase } });
      };
      if (Date.now() >= current.expiresAt) return setPhase('expired');
      try {
        const status = await getParcelStatus(current.code, current.senderKey);
        if (status.outdatedClaim && get().current?.code === current.code) {
          set({ current: { ...current, outdatedClaim: true } });
        }
      } catch (err) {
        if (!(err instanceof HubError)) return;
        if (err.status === 404) setPhase(phaseWhenMissing(current.expiresAt, Date.now()));
        else if (err.status === 410) setPhase('expired');
        // network or other errors: the next poll retries
      }
    },

    async cancel() {
      const { current } = get();
      if (!current) return;
      try {
        await cancelParcel(current.code, current.senderKey);
      } catch (err) {
        // Already received or expired: nothing left to delete in the Hub.
        if (!(err instanceof HubError && err.status === 404)) {
          toast(parcelErrorText(err), 'error');
          return;
        }
      }
      set({ current: null });
      toast(t('parcel.canceled'));
    },

    dismiss() {
      set({ current: null });
    },

    setPendingCode(code) {
      set({ pendingCode: code });
    },

    async receive(input) {
      const code = parseParcelInput(input);
      if (!code) return 'invalid';
      let claimed;
      try {
        claimed = await claimParcel(code);
      } catch (err) {
        toast(parcelErrorText(err), 'error');
        return 'error';
      }
      return claimed.spotify ? receiveSpotify(claimed.spotify) : receiveSongs(claimed);
    },
  };
});
