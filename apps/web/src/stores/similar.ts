import { create } from 'zustand';
import { PRIORITY, type DownloadPriority } from '../downloads/types';
import { t, useI18n } from '../i18n';
import { kvGet, kvSet } from '../offline/db';
import { mainLibraryIds } from '../lib/mainLibrary';
import { savedCopyOf } from '../lib/savedCopy';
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
import { protectedSuggestions } from '../similar/protect';
import { rankCandidates, SIMILAR_TASTE_WEIGHT, withNewArtists } from '../similar/rank';
import { addSeen, seenAsSongs, type SeenMap } from '../similar/seen';
import {
  MIX_WAIT_MS,
  SUGGESTION_WAIT_MS,
  waitForSuggestion,
  type SuggestionState,
  type WaitOutcome,
} from '../similar/wait';
import { isSuggestionId, suggestionIdFor, type EphemeralTrack } from '../similar/types';
import { youtubeCandidates, type Candidate } from '../similar/youtube';
import { idbStatsRepo } from '../stats/repo';
import type { LocalTrack } from '../storage/types';
import { artistKey } from '../taste/score';
import type { Affinity } from '../taste/types';
import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import { canUseNetwork } from './connectivity';
import { useDownloads } from './downloads';
import { useLibrary } from './library';
import { usePlayer } from './player';
import { usePrefs } from './prefs';
import { loadAffinity, recordKeep } from './taste';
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
const SEED_LOOKAHEAD = 3;
/** Share of the YouTube picks reserved for artists the library does not have. */
const NEW_ARTIST_SHARE = 0.2;
const PLAYS_WINDOW_MS = 90 * 24 * 3600 * 1000;

const player = () => usePlayer.getState();

const isSaved = (id: string) => !!savedCopyOf(id, useLibrary.getState().tracks);

/** Downloads the video to the library, or retries the download that failed. */
async function saveToLibrary({ title, artist, suggestion }: EphemeralTrack) {
  const { videoId, thumbnail } = suggestion;
  const downloads = useDownloads.getState();
  const last = downloads.jobs.filter((j) => j.videoId === videoId).at(-1);
  if (last?.status === 'error') return downloads.retry(last.id);
  await downloads.enqueue([{ videoId, title, author: artist, thumbnail }], { quiet: true });
}

interface SimilarState {
  tracks: Record<string, EphemeralTrack>;
  /** A search is running: the button shows a spinner. */
  busy: boolean;
  /** `init()` finished. */
  ready: boolean;
  init(): Promise<void>;
  /** Turns off if on or searching; otherwise `shuffleIn()`. */
  toggle(): Promise<void>;
  /** Cancels any search and removes the suggestions that had not played. */
  turnOff(): void;
  shuffleIn(): Promise<void>;
  /** Adds the videos not stored yet; returns the `sg-` ids of all of them. */
  adopt(videos: readonly RelatedVideo[]): string[];
  /** Downloads one for a mix, retrying a failed one, and resolves when it ends. */
  preload(id: string): Promise<WaitOutcome>;
  /** Cancels what the phone is downloading only for a mix; those waits end as 'cancelled'. */
  cancelMixDownloads(): void;
  /** Forgets the failed mark so they are tried again; downloads nothing. */
  retryFailed(ids: readonly string[]): void;
  /** Songs never to suggest again; a fresh object on every call. */
  known(): KnownSongs;
  /** Saves it to the library; false for an unknown song. */
  keep(id: string): Promise<boolean>;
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

async function libraryContext(now: number, affinity: Affinity | null): Promise<LibraryContext> {
  const { tracks, order, playlists } = useLibrary.getState();
  const plays = await idbStatsRepo.listBetween(now - PLAYS_WINDOW_MS, now);
  return {
    tracks: mainLibraryIds(order, tracks, playlists).map((id) => tracks[id]!),
    playlists,
    plays: plays.map((r) => ({ trackId: r.trackId, startedAt: r.startedAt })),
    affinity,
  };
}

interface Search {
  /** Closest and most liked first. */
  candidates: Candidate[];
  /** Null when only new songs are wanted. */
  library: LibraryContext | null;
}

/** Everything a choice needs that takes time to get; null when YouTube failed. */
async function searchSimilar(
  seeds: readonly LocalTrack[],
  affinity: Affinity | null,
  now: number,
): Promise<Search | null> {
  const includeOwn = usePrefs.getState().similarIncludeOwn;
  const candidates = await youtubeCandidates(seeds, useI18n.getState().language);
  if (candidates === null) return null;
  return {
    candidates: rankCandidates(candidates, affinity, SIMILAR_TASTE_WEIGHT),
    library: includeOwn ? await libraryContext(now, affinity) : null,
  };
}

/** Tells whether an artist is missing from the library. */
function newArtistCheck(): (author: string) => boolean {
  const own = Object.values(useLibrary.getState().tracks);
  const keys = new Set(own.map((track) => artistKey(track.artist)));
  return (author) => !keys.has(artistKey(author));
}

export const useSimilar = create<SimilarState>((set, get) => {
  let started = false;
  let seen: SeenMap = {};
  let refilling = false;
  let refillDone: Promise<void> = Promise.resolve();
  let lastRefillFailAt = -Infinity;
  /** Goes up on every turn off: a search started before it must not touch anything. */
  let epoch = 0;
  /** Downloads asked to the phone and not finished, with the highest priority asked. */
  const inFlight = new Map<string, DownloadPriority>();
  /** Finished ones being stored: asking again now could download them twice. */
  const storing = new Set<string>();
  /** Already asked again after a canceled result: a second one in a row counts as a failure. */
  const retriedAfterCancel = new Set<string>();
  /** Cancelled and not asked again: the phone may get the job after the cancellation. */
  const dropped = new Set<string>();
  const mixWaits = new Map<string, AbortController>();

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
    return !!track && !isSaved(id) && !track.locations.device && !track.suggestion.failed;
  };

  /** Whether the phone still has to be told: not asked yet, or asked with a lower priority. */
  function mustAsk(id: string, priority: DownloadPriority) {
    const asked = inFlight.get(id);
    if (asked === undefined) return true;
    if (storing.has(id)) return false;
    // `now` is always repeated: the phone lowers it to `soon` when another song is touched.
    return priority > asked || priority === PRIORITY.now;
  }

  /** Starts a suggestion's download, or raises its priority; safe to call twice. */
  function startDownload(id: string, priority: DownloadPriority) {
    if (!needsDownload(id) || !mustAsk(id, priority)) return;
    const asked = inFlight.get(id);
    inFlight.set(id, priority);
    dropped.delete(id);
    const sent = downloadSuggestion(get().tracks[id]!, priority).then(() => {
      if (dropped.has(id)) cancelJob(id);
    });
    sent.catch((err: unknown) => {
      console.warn('Suggestion download failed', err);
      if (asked !== undefined) {
        // Only the raise failed: the phone still has the job as it was.
        if (inFlight.has(id)) inFlight.set(id, asked);
        return;
      }
      inFlight.delete(id);
      const track = get().tracks[id];
      if (track) patchTrack(id, { suggestion: { ...track.suggestion, failed: true } });
    });
  }

  /** Downloads the next suggestions (the current one included) before their turn. */
  function prefetch() {
    const p = player();
    const ahead = [...(p.currentId ? [p.currentId] : []), ...upcomingIds(p)];
    const wanted = (id: string) =>
      isSuggestionId(id) && needsDownload(id) && mustAsk(id, PRIORITY.soon);
    for (const id of idsToPrefetch(ahead, wanted)) startDownload(id, PRIORITY.soon);
  }

  function gateState(id: string): SuggestionState {
    // Saved to the library: it plays from there, with or without the temporary file.
    if (isSaved(id)) return 'ready';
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

  const waitFor = (
    id: string,
    priority: DownloadPriority,
    timeoutMs: number,
    signal: AbortSignal,
  ): Promise<WaitOutcome> =>
    waitForSuggestion(id, {
      state: gateState,
      subscribe: (listener) => useSimilar.subscribe(listener),
      request: (wantedId) => startDownload(wantedId, priority),
      signal,
      timeoutMs,
    });

  function retryFailed(ids: readonly string[]) {
    for (const id of ids) {
      retriedAfterCancel.delete(id);
      const track = get().tracks[id];
      if (track?.suggestion.failed)
        patchTrack(id, { suggestion: { ...track.suggestion, failed: false } });
    }
  }

  const cancelJob = (id: string) =>
    void Downloader.cancel({ jobId: id }).catch(warn('cancel suggestion'));

  function cancelDownload(id: string) {
    retriedAfterCancel.delete(id);
    if (!inFlight.delete(id)) return;
    dropped.add(id);
    cancelJob(id);
  }

  /** Jobs raised to `soon` or `now` are wanted by the player and go on. */
  function cancelMixDownloads() {
    for (const [id, priority] of inFlight) {
      // `normal` is what was left from before the app opened and nothing has asked for since.
      if (priority > PRIORITY.mix || storing.has(id)) continue;
      mixWaits.get(id)?.abort();
      cancelDownload(id);
    }
  }

  async function onFinished(result: Parameters<typeof applySuggestionResult>[0]) {
    storing.add(result.jobId);
    const patch = await applySuggestionResult(result);
    storing.delete(result.jobId);
    // Cancelling takes it out of `inFlight`: still being there means it was asked for again.
    const wanted = inFlight.get(result.jobId);
    inFlight.delete(result.jobId);
    const track = get().tracks[result.jobId];
    if (!track) {
      await deleteSuggestionFiles(result.jobId);
      return;
    }
    if (!('failed' in patch)) {
      retriedAfterCancel.delete(track.id);
      patchTrack(track.id, patch);
    } else if (result.code === 'canceled' && !retriedAfterCancel.has(track.id)) {
      // A late answer to our own cancel: the song was adopted again, so it has not failed.
      retriedAfterCancel.add(track.id);
      if (wanted !== undefined) startDownload(track.id, wanted);
    } else {
      patchTrack(track.id, { suggestion: { ...track.suggestion, failed: true } });
    }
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

  /** Current song, the last suggestion that played (unless disliked), the next own one. */
  function refillSeeds(p: PlayerState, affinity: Affinity | null): LocalTrack[] {
    const lastPlayed = Object.values(get().tracks)
      .filter((x) => x.suggestion.playedAt !== null && x.id !== p.currentId)
      .sort((a, b) => b.suggestion.playedAt! - a.suggestion.playedAt!)[0];
    const disliked = !!lastPlayed && !!affinity && affinity(lastPlayed) < 0;
    const nextOwn = stripSuggestions(upcomingIds(p), new Set(p.suggested))[0];
    const ids = [...new Set([p.currentId, disliked ? undefined : lastPlayed?.id, nextOwn])];
    return ids
      .map((id) => (id ? lookup(id) : undefined))
      .filter((track): track is LocalTrack => !!track)
      .slice(0, REFILL_SEEDS);
  }

  /** Picks from a search that still applies, and stores the YouTube ones. */
  function choosePicks(
    search: Search,
    seeds: readonly LocalTrack[],
    exclude: ReadonlySet<string>,
    count: number,
    now: number,
  ): string[] {
    const { library } = search;
    const own = library ? pickFromLibrary(seeds, library, exclude, count) : [];
    const videos = withNewArtists(
      filterYoutube(search.candidates, knownToUser(), Infinity),
      library ? Math.ceil(count / 2) : count,
      newArtistCheck(),
      NEW_ARTIST_SHARE,
    );
    const picks = mergePicks(
      own,
      videos.map((v) => suggestionIdFor(v.id)),
      count,
    );
    if (picks.length) {
      addToStore(
        videos.filter((v) => picks.includes(suggestionIdFor(v.id))),
        now,
      );
    }
    return picks;
  }

  const sameSpot = (a: PlayerState, b: PlayerState) =>
    a.currentId === b.currentId && a.context === b.context && a.index === b.index;

  /** Quietly asks for new suggestions so the list never runs out of them. */
  async function refill(stale: () => boolean) {
    const p = player();
    const size = refillSize(pendingCount(p));
    if (!size) return;
    const now = Date.now();
    const affinity = await loadAffinity(now);
    const seeds = refillSeeds(p, affinity);
    if (stale() || !seeds.length) return;
    const search = await searchSimilar(seeds, affinity, now);
    if (stale()) return;
    if (!search) throw new Error('YouTube related songs failed');
    if (!sameSpot(p, player())) return;
    const exclude = new Set([...(p.currentId ? [p.currentId] : []), ...upcomingIds(p)]);
    const picks = choosePicks(search, seeds, exclude, size, now);
    if (!picks.length) throw new Error('No new similar songs');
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
    const run = epoch;
    const stale = () => run !== epoch;
    refillDone = refill(stale)
      .catch((err: unknown) => {
        console.warn('Could not refill similar songs', err);
        if (!stale()) lastRefillFailAt = Date.now();
      })
      .finally(() => {
        if (!stale()) refilling = false;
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
    // Their priority is unknown here: 0, so that any request reaches the phone again.
    for (const id of [...pending.queued, pending.current])
      if (id && isSuggestionId(id) && !inFlight.has(id)) inFlight.set(id, PRIORITY.normal);
    for (const result of pending.results)
      if (isSuggestionId(result.jobId)) await onFinished(result);
  }

  /** The seeds are the current song and the next 3 that are the user's own. */
  function seedsFor(own: readonly string[]): LocalTrack[] {
    const p = player();
    const ids = [p.currentId, ...stripSuggestions([...p.queue, ...own], new Set(p.suggested))];
    return ids
      .slice(0, SEED_LOOKAHEAD + 1)
      .map((id) => (id ? lookup(id) : undefined))
      .filter((track): track is LocalTrack => !!track);
  }

  /** Builds the new suggestions and mixes them into the upcoming songs. */
  async function mixIntoUpcoming(stale: () => boolean) {
    const p = player();
    const now = Date.now();
    const own = stripSuggestions(p.context.slice(p.index + 1), new Set(p.suggested));
    const count = suggestionCount(own.length);
    const seeds = seedsFor(own);
    const exclude = new Set([...(p.currentId ? [p.currentId] : []), ...p.queue, ...own]);
    const { currentId, context, index } = p;
    const affinity = await loadAffinity(now);
    if (stale()) return;
    const search = await searchSimilar(seeds, affinity, now);
    if (stale()) return;
    if (!search) return toast(t('similar.youtubeFailed'), 'error');
    // The search can take seconds: if the song or the list changed meanwhile, `own` is stale and
    // applying it would repeat the current song or mix in the old list. Drop it silently.
    const now2 = player();
    if (now2.currentId !== currentId || now2.context !== context || now2.index !== index) return;
    const picks = choosePicks(search, seeds, exclude, count, now);
    if (!picks.length) return toast(t(search.library ? 'similar.none' : 'similar.noneNew'));
    player().setUpcoming(interleave(own, picks, Math.random), picks);
    toast(t('similar.added', { count: picks.length }));
    await get().cleanup();
  }

  return {
    tracks: {},
    busy: false,
    ready: false,

    async init() {
      if (!isNative || started) return;
      started = true;
      set({ tracks: (await kvGet<Record<string, EphemeralTrack>>(STORE_KEY)) ?? {} });
      seen = (await kvGet<SeenMap>(SEEN_KEY)) ?? {};
      registerSuggestionGate({
        status: gateStatus,
        wait: (id, signal) => waitFor(id, PRIORITY.now, SUGGESTION_WAIT_MS, signal),
      });
      void Downloader.addListener('finished', (result) => {
        if (isSuggestionId(result.jobId)) void onFinished(result);
      });
      await applyNativeResults();
      watchPlayer();
      await get().cleanup();
      setInterval(() => void get().cleanup(), CLEANUP_MS);
      prefetch();
      set({ ready: true });
    },

    async toggle() {
      if (get().busy || player().similarOn) get().turnOff();
      else await get().shuffleIn();
    },

    turnOff() {
      epoch++;
      refilling = false;
      refillDone = Promise.resolve();
      set({ busy: false });
      player().stopSimilar();
      toast(t('similar.turnedOff'));
      void get().cleanup().catch(warn('clean similar'));
    },

    async shuffleIn() {
      if (!isNative || get().busy) return;
      if (!player().currentId) return toast(t('similar.nothingPlaying'));
      if (!canUseNetwork()) return toast(t('similar.offline'), 'error');
      set({ busy: true });
      const run = epoch;
      const stale = () => run !== epoch;
      try {
        // A refill in flight would overwrite (or be overwritten by) this result: let it finish.
        await refillDone;
        if (!stale()) await mixIntoUpcoming(stale);
      } catch (err) {
        console.error('Could not add similar songs', err);
        if (!stale()) toast(t('toast.error'), 'error');
      } finally {
        if (!stale()) {
          set({ busy: false });
          // A refill skipped while this ran would otherwise wait for the next song change.
          maybeRefill();
        }
      }
    },

    adopt(videos) {
      const missing = videos.filter((v) => !get().tracks[suggestionIdFor(v.id)]);
      if (missing.length) addToStore(missing, Date.now());
      return videos.map((v) => suggestionIdFor(v.id));
    },

    preload(id) {
      retryFailed([id]);
      const wait = new AbortController();
      mixWaits.set(id, wait);
      return waitFor(id, PRIORITY.mix, MIX_WAIT_MS, wait.signal);
    },

    cancelMixDownloads,

    retryFailed,

    known: knownToUser,

    async keep(id) {
      const track = get().tracks[id];
      if (!track) return isSaved(id);
      // Before waiting: the download can take a while to be queued.
      if (track.suggestion.keptAt === null) {
        patchTrack(id, { suggestion: { ...track.suggestion, keptAt: Date.now() } });
        recordKeep({ trackId: id, title: track.title, artist: track.artist });
      }
      if (!isSaved(id)) await saveToLibrary(track);
      return true;
    },

    async cleanup() {
      const p = player();
      const inUse = new Set([...(p.currentId ? [p.currentId] : []), ...p.queue, ...p.context]);
      const records = Object.values(get().tracks).map((x) => ({
        id: x.id,
        addedAt: x.suggestion.addedAt,
        playedAt: x.suggestion.playedAt,
      }));
      const gone = expiredSuggestions(
        records,
        Date.now(),
        inUse,
        p.currentId,
        // The list as it was opened: a mix that changes while it plays keeps its songs until
        // another list replaces it. "Add similar songs" never puts its own ones there.
        new Set([...protectedSuggestions(), ...p.original]),
      );
      if (!gone.length) return;
      const rest = { ...get().tracks };
      for (const id of gone) delete rest[id];
      set({ tracks: rest });
      save();
      gone.forEach(cancelDownload);
      await Promise.all(gone.map((id) => deleteSuggestionFiles(id)));
    },
  };
});

export function findSuggestion(id: string): EphemeralTrack | undefined {
  return useSimilar.getState().tracks[id];
}
