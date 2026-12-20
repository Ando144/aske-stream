import { create } from 'zustand';
import { t, useI18n } from '../i18n';
import { kvGet, kvSet } from '../offline/db';
import { mainLibraryIds } from '../lib/mainLibrary';
import { Downloader } from '../native/downloader';
import { isNative } from '../native/platform';
import type { PlayerState } from '../player/types';
import { registerSuggestionGate, type GateStatus } from '../player/suggestionGate';
import {
  applySuggestionResult,
  deleteSuggestionFiles,
  downloadSuggestion,
} from '../similar/download';
import { expiredSuggestions } from '../similar/expiry';
import { knownSongs, type KnownSongs } from '../similar/dedupe';
import {
  idsToPrefetch,
  interleave,
  mergePicks,
  pendingCount,
  placeRefill,
  refillSize,
  shouldRefill,
  stripSuggestions,
  suggestionCount,
} from '../similar/mix';
import { filterYoutube, pickFromLibrary, type LibraryContext } from '../similar/pick';
import { addSeen, seenAsSongs, type SeenMap } from '../similar/seen';
import { SUGGESTION_WAIT_MS, waitForSuggestion, type SuggestionState } from '../similar/wait';
import { isSuggestionId, suggestionIdFor, type EphemeralTrack } from '../similar/types';
import { youtubeCandidates } from '../similar/youtube';
import { idbStatsRepo } from '../stats/repo';
import type { LocalTrack } from '../storage/types';
import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import { canUseNetwork } from './connectivity';
import { useDownloads } from './downloads';
import { useLibrary } from './library';
import { usePlayer } from './player';
import { usePrefs } from './prefs';
import { toast } from './ui';

/**
 * "Add similar songs": temporary YouTube suggestions (downloaded shortly before they play and
 * deleted 15 minutes after) mixed into the upcoming songs together with similar library songs.
 */

const STORE_KEY = 'similar-v1';
const SEEN_KEY = 'similar-seen-v1';
const REFILL_RETRY_MS = 5 * 60_000;
const REFILL_SEEDS = 3;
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
  let seen: SeenMap = {};
  let refilling = false;
  let refillDone: Promise<void> = Promise.resolve();
  let lastRefillFailAt = -Infinity;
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

  /** Starts one suggestion's download if it has not started; safe to call twice. */
  function startDownload(id: string) {
    if (!needsDownload(id)) return;
    inFlight.add(id);
    downloadSuggestion(get().tracks[id]!).catch((err: unknown) => {
      console.warn('Suggestion download failed', err);
      inFlight.delete(id);
      const track = get().tracks[id];
      if (track) patchTrack(id, { suggestion: { ...track.suggestion, failed: true } });
    });
  }

  /** Downloads the next suggestions (the current one included) before their turn. */
  function prefetch() {
    const p = player();
    const ahead = [...(p.currentId ? [p.currentId] : []), ...upcomingIds(p)];
    for (const id of idsToPrefetch(ahead, (x) => isSuggestionId(x) && needsDownload(x))) {
      startDownload(id);
    }
  }

  function gateState(id: string): SuggestionState {
    const track = get().tracks[id];
    if (!track) return 'missing';
    if (track.locations.device) return 'ready';
    return track.suggestion.failed ? 'failed' : 'pending';
  }

  const gateStatus = (id: string): GateStatus => {
    if (!isSuggestionId(id)) return 'none';
    const state = gateState(id);
    if (state === 'ready') return 'none';
    return state === 'pending' ? 'pending' : 'failed';
  };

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
    // Only count it once its audio is there: a failed or timed-out preparation is not a listen.
    if (track && track.suggestion.playedAt === null && gateState(track.id) === 'ready') {
      const at = Date.now();
      patchTrack(track.id, { suggestion: { ...track.suggestion, playedAt: at } });
      seen = addSeen(seen, track.suggestion.videoId, {
        title: track.title,
        artist: track.artist,
        at,
      });
      void kvSet(SEEN_KEY, seen).catch(warn('save seen'));
    }
  }

  /** Songs the user has, has heard or already got suggested: never suggest them again. */
  function knownToUser(): KnownSongs {
    const own = Object.values(useLibrary.getState().tracks);
    const suggested = Object.values(get().tracks).map((x) => ({
      title: x.title,
      artist: x.artist,
      sourceRef: x.suggestion.videoId,
    }));
    return knownSongs([...own, ...suggested, ...seenAsSongs(seen)], Object.keys(seen));
  }

  function addToStore(videos: readonly RelatedVideo[], now: number) {
    set({
      tracks: {
        ...get().tracks,
        ...Object.fromEntries(videos.map((v) => [suggestionIdFor(v.id), toEphemeral(v, now)])),
      },
    });
    save();
  }

  /** Current song, the last suggestion that played, then the next own song; at most 3. */
  function refillSeeds(p: PlayerState): LocalTrack[] {
    const lastPlayed = Object.values(get().tracks)
      .filter((x) => x.suggestion.playedAt !== null && x.id !== p.currentId)
      .sort((a, b) => b.suggestion.playedAt! - a.suggestion.playedAt!)[0];
    const nextOwn = stripSuggestions(upcomingIds(p), new Set(p.suggested))[0];
    const ids = [...new Set([p.currentId, lastPlayed?.id, nextOwn])];
    return ids
      .map((id) => (id ? lookup(id) : undefined))
      .filter((track): track is LocalTrack => !!track)
      .slice(0, REFILL_SEEDS);
  }

  const sameSpot = (a: PlayerState, b: PlayerState) =>
    a.currentId === b.currentId && a.context === b.context && a.index === b.index;

  /** Quietly asks for new suggestions so the list never runs out of them. */
  async function refill() {
    const p = player();
    const size = refillSize(pendingCount(p));
    const seeds = refillSeeds(p);
    if (!size || !seeds.length) return;
    const now = Date.now();
    const includeOwn = usePrefs.getState().similarIncludeOwn;
    const candidates = await youtubeCandidates(seeds, useI18n.getState().language);
    if (candidates === null) throw new Error('YouTube related songs failed');
    const libraryCtx = includeOwn ? await libraryContext(now) : null;
    if (!sameSpot(p, player())) return;
    const exclude = new Set([...(p.currentId ? [p.currentId] : []), ...upcomingIds(p)]);
    const library = libraryCtx ? pickFromLibrary(seeds, libraryCtx, exclude, size) : [];
    const videos = filterYoutube(
      candidates,
      knownToUser(),
      includeOwn ? Math.ceil(size / 2) : size,
    );
    const picks = mergePicks(
      library,
      videos.map((v) => suggestionIdFor(v.id)),
      size,
    );
    if (!picks.length) throw new Error('No new similar songs');
    addToStore(
      videos.filter((v) => picks.includes(suggestionIdFor(v.id))),
      now,
    );
    const placed = placeRefill(
      p.context.slice(p.index + 1),
      new Set(p.suggested),
      picks,
      Math.random,
    );
    player().setUpcoming(placed, [...p.suggested, ...picks]);
    prefetch();
  }

  function maybeRefill() {
    const p = player();
    if (!p.currentId || !shouldRefill(pendingCount(p), p.similarOn, get().busy || refilling))
      return;
    if (!canUseNetwork() || Date.now() - lastRefillFailAt < REFILL_RETRY_MS) return;
    refilling = true;
    refillDone = refill()
      .catch((err: unknown) => {
        console.warn('Could not refill similar songs', err);
        lastRefillFailAt = Date.now();
      })
      .finally(() => {
        refilling = false;
      });
  }

  function watchPlayer() {
    usePlayer.subscribe((s, prev) => {
      if (s.currentId !== prev.currentId || s.preparingId !== prev.preparingId) {
        markPlayed(s.currentId);
      }
      const moved =
        s.currentId !== prev.currentId ||
        s.queue !== prev.queue ||
        s.context !== prev.context ||
        s.index !== prev.index;
      if (moved) {
        prefetch();
        maybeRefill();
      }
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
    const includeOwn = usePrefs.getState().similarIncludeOwn;
    const library = includeOwn ? pickFromLibrary(seeds, libraryCtx, exclude, count) : [];
    const videos = filterYoutube(
      candidates,
      knownToUser(),
      includeOwn ? Math.ceil(count / 2) : count,
    );
    const picks = mergePicks(
      library,
      videos.map((v) => suggestionIdFor(v.id)),
      count,
    );
    if (!picks.length) return toast(t(includeOwn ? 'similar.none' : 'similar.noneNew'));
    addToStore(
      videos.filter((v) => picks.includes(suggestionIdFor(v.id))),
      now,
    );
    player().setUpcoming(interleave(own, picks, Math.random), picks);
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
      seen = (await kvGet<SeenMap>(SEEN_KEY)) ?? {};
      registerSuggestionGate({
        status: gateStatus,
        wait: (id, signal) =>
          waitForSuggestion(id, {
            state: gateState,
            subscribe: (listener) => useSimilar.subscribe(listener),
            request: startDownload,
            signal,
            timeoutMs: SUGGESTION_WAIT_MS,
          }),
      });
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
        // A refill in flight would overwrite (or be overwritten by) this result: let it finish.
        await refillDone;
        await mixIntoUpcoming();
      } catch (err) {
        console.error('Could not add similar songs', err);
        toast(t('toast.error'), 'error');
      } finally {
        set({ busy: false });
        // A refill skipped while this ran would otherwise wait for the next song change.
        maybeRefill();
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
