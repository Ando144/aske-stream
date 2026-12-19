import { create } from 'zustand';
import { t, useI18n } from '../i18n';
import { kvGet, kvSet } from '../offline/db';
import { mainLibraryIds } from '../lib/mainLibrary';
import { Downloader } from '../native/downloader';
import { isNative } from '../native/platform';
import type { PlayerState } from '../player/types';
import {
  applySuggestionResult,
  deleteSuggestionFiles,
  downloadSuggestion,
} from '../similar/download';
import { expiredSuggestions } from '../similar/expiry';
import {
  idsToPrefetch,
  interleave,
  mergePicks,
  stripSuggestions,
  suggestionCount,
} from '../similar/mix';
import { filterYoutube, pickFromLibrary, type LibraryContext } from '../similar/pick';
import { isSuggestionId, suggestionIdFor, type EphemeralTrack } from '../similar/types';
import { youtubeCandidates } from '../similar/youtube';
import { idbStatsRepo } from '../stats/repo';
import type { LocalTrack } from '../storage/types';
import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import { canUseNetwork } from './connectivity';
import { useDownloads } from './downloads';
import { useLibrary } from './library';
import { usePlayer } from './player';
import { toast } from './ui';

/**
 * "Add similar songs": temporary YouTube suggestions (downloaded shortly before they play and
 * deleted 15 minutes after) mixed into the upcoming songs together with similar library songs.
 */

const STORE_KEY = 'similar-v1';
const CLEANUP_MS = 60_000;
const SEED_LOOKAHEAD = 5;
const PLAYS_WINDOW_MS = 90 * 24 * 3600 * 1000;

const player = () => usePlayer.getState();

interface SimilarState {
  tracks: Record<string, EphemeralTrack>;
  /** The button shows a spinner and is disabled. */
  busy: boolean;
  init(): Promise<void>;
  shuffleIn(): Promise<void>;
  keep(id: string): Promise<void>;
  cleanup(): Promise<void>;
}

/** Songs after the current one: the queue first, then the rest of the list. */
function upcomingIds(p: PlayerState): string[] {
  return [...p.queue, ...p.context.slice(p.index + 1)];
}

function toEphemeral(video: RelatedVideo, now: number): EphemeralTrack {
  return {
    id: suggestionIdFor(video.id),
    title: video.title,
    artist: video.author,
    album: '',
    durationMs: Math.round((video.duration ?? 0) * 1000),
    sizeBytes: 0,
    bitrateKbps: null,
    hasCover: false,
    kind: 'music',
    source: 'youtube',
    sourceRef: video.id,
    likedAt: null,
    createdAt: now,
    locations: {},
    mime: 'audio/webm',
    suggestion: {
      videoId: video.id,
      thumbnail: video.thumbnail,
      addedAt: now,
      playedAt: null,
      keptAt: null,
    },
  };
}

async function libraryContext(now: number): Promise<LibraryContext> {
  const { tracks, order, playlists } = useLibrary.getState();
  const plays = await idbStatsRepo.listBetween(now - PLAYS_WINDOW_MS, now);
  return {
    tracks: mainLibraryIds(order, tracks, playlists).map((id) => tracks[id]!),
    playlists,
    plays: plays.map((r) => ({ trackId: r.trackId, startedAt: r.startedAt })),
  };
}

export const useSimilar = create<SimilarState>((set, get) => {
  let started = false;
  const inFlight = new Set<string>();

  const save = () => void kvSet(STORE_KEY, get().tracks).catch(warn('save similar'));
  const warn = (what: string) => (err: unknown) => console.warn(what, err);

  function patchTrack(id: string, patch: Partial<EphemeralTrack>) {
    const track = get().tracks[id];
    if (!track) return false;
    set({ tracks: { ...get().tracks, [id]: { ...track, ...patch } } });
    save();
    return true;
  }

  const lookup = (id: string): LocalTrack | undefined =>
    useLibrary.getState().tracks[id] ?? get().tracks[id];

  const needsDownload = (id: string) => {
    const track = get().tracks[id];
    return !!track && !track.locations.device && !track.suggestion.failed && !inFlight.has(id);
  };

  /** Downloads the next suggestions (the current one included) before their turn. */
  function prefetch() {
    const p = player();
    const ahead = [...(p.currentId ? [p.currentId] : []), ...upcomingIds(p)];
    for (const id of idsToPrefetch(ahead, (x) => isSuggestionId(x) && needsDownload(x))) {
      inFlight.add(id);
      downloadSuggestion(get().tracks[id]!).catch((err: unknown) => {
        console.warn('Suggestion download failed', err);
        inFlight.delete(id);
        patchTrack(id, { suggestion: { ...get().tracks[id]!.suggestion, failed: true } });
      });
    }
  }

  async function onFinished(result: Parameters<typeof applySuggestionResult>[0]) {
    const patch = await applySuggestionResult(result);
    inFlight.delete(result.jobId);
    const track = get().tracks[result.jobId];
    if (!track) {
      await deleteSuggestionFiles(result.jobId);
      return;
    }
    if ('failed' in patch)
      patchTrack(track.id, { suggestion: { ...track.suggestion, failed: true } });
    else patchTrack(track.id, patch);
    prefetch();
  }

  function markPlayed(id: string | null) {
    const track = id ? get().tracks[id] : undefined;
    if (track && track.suggestion.playedAt === null) {
      patchTrack(track.id, { suggestion: { ...track.suggestion, playedAt: Date.now() } });
    }
  }

  function watchPlayer() {
    usePlayer.subscribe((s, prev) => {
      if (s.currentId !== prev.currentId) markPlayed(s.currentId);
      const moved =
        s.currentId !== prev.currentId ||
        s.queue !== prev.queue ||
        s.context !== prev.context ||
        s.index !== prev.index;
      if (moved) prefetch();
    });
  }

  async function applyNativeResults() {
    const pending = await Downloader.pending().catch(() => null);
    if (!pending) return;
    for (const id of [...pending.queued, pending.current])
      if (id && isSuggestionId(id)) inFlight.add(id);
    for (const result of pending.results)
      if (isSuggestionId(result.jobId)) await onFinished(result);
  }

  /** The seeds are the current song and the next 5 that are the user's own. */
  function seedsFor(own: readonly string[]): LocalTrack[] {
    const p = player();
    const ids = [p.currentId, ...stripSuggestions([...p.queue, ...own], new Set(p.suggested))];
    return ids
      .slice(0, SEED_LOOKAHEAD + 1)
      .map((id) => (id ? lookup(id) : undefined))
      .filter((track): track is LocalTrack => !!track);
  }

  /** Builds the new suggestions and mixes them into the upcoming songs. */
  async function mixIntoUpcoming() {
    const p = player();
    const now = Date.now();
    const own = stripSuggestions(p.context.slice(p.index + 1), new Set(p.suggested));
    const count = suggestionCount(own.length);
    const seeds = seedsFor(own);
    const exclude = new Set([...(p.currentId ? [p.currentId] : []), ...p.queue, ...own]);
    const { currentId, context, index } = p;
    const candidates = await youtubeCandidates(seeds, useI18n.getState().language);
    if (candidates === null) return toast(t('similar.youtubeFailed'), 'error');
    const libraryCtx = await libraryContext(now);
    // The search can take seconds: if the song or the list changed meanwhile, `own` is stale and
    // applying it would repeat the current song or mix in the old list. Drop it silently.
    const now2 = player();
    if (now2.currentId !== currentId || now2.context !== context || now2.index !== index) return;
    const library = pickFromLibrary(seeds, libraryCtx, exclude, count);
    const known = new Set(Object.values(get().tracks).map((x) => x.suggestion.videoId));
    const all = Object.values(useLibrary.getState().tracks);
    const videos = filterYoutube(candidates, all, known, Math.ceil(count / 2));
    const picks = mergePicks(
      library,
      videos.map((v) => suggestionIdFor(v.id)),
      count,
    );
    if (!picks.length) return toast(t('similar.none'));
    const fresh = videos.filter((v) => picks.includes(suggestionIdFor(v.id)));
    set({
      tracks: {
        ...get().tracks,
        ...Object.fromEntries(fresh.map((v) => [suggestionIdFor(v.id), toEphemeral(v, now)])),
      },
    });
    player().setUpcoming(interleave(own, picks, Math.random), picks);
    save();
    toast(t('similar.added', { count: picks.length }));
    await get().cleanup();
  }

  return {
    tracks: {},
    busy: false,

    async init() {
      if (!isNative || started) return;
      started = true;
      set({ tracks: (await kvGet<Record<string, EphemeralTrack>>(STORE_KEY)) ?? {} });
      void Downloader.addListener('finished', (result) => {
        if (isSuggestionId(result.jobId)) void onFinished(result);
      });
      await applyNativeResults();
      watchPlayer();
      await get().cleanup();
      setInterval(() => void get().cleanup(), CLEANUP_MS);
      prefetch();
    },

    async shuffleIn() {
      if (!isNative || get().busy) return;
      if (!player().currentId) return toast(t('similar.nothingPlaying'));
      if (!canUseNetwork()) return toast(t('similar.offline'), 'error');
      set({ busy: true });
      try {
        await mixIntoUpcoming();
      } catch (err) {
        console.error('Could not add similar songs', err);
        toast(t('toast.error'), 'error');
      } finally {
        set({ busy: false });
      }
    },

    async keep(id) {
      const track = get().tracks[id];
      if (!track) return;
      const { videoId, thumbnail } = track.suggestion;
      await useDownloads
        .getState()
        .enqueue([{ videoId, title: track.title, author: track.artist, thumbnail }], {
          quiet: true,
        });
      patchTrack(id, { suggestion: { ...track.suggestion, keptAt: Date.now() } });
      toast(t('similar.kept'));
    },

    async cleanup() {
      const p = player();
      const inUse = new Set([...(p.currentId ? [p.currentId] : []), ...p.queue, ...p.context]);
      const records = Object.values(get().tracks).map((x) => ({
        id: x.id,
        addedAt: x.suggestion.addedAt,
        playedAt: x.suggestion.playedAt,
      }));
      const gone = expiredSuggestions(records, Date.now(), inUse, p.currentId);
      if (!gone.length) return;
      const rest = { ...get().tracks };
      for (const id of gone) delete rest[id];
      set({ tracks: rest });
      save();
      await Promise.all(gone.map((id) => deleteSuggestionFiles(id)));
    },
  };
});

export function findSuggestion(id: string): EphemeralTrack | undefined {
  return useSimilar.getState().tracks[id];
}
