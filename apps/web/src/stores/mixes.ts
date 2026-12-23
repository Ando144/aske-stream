import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import { create } from 'zustand';
import { isActive } from '../downloads/jobsStore';
import { t, useI18n } from '../i18n';
import { mainLibraryIds } from '../lib/mainLibrary';
import { isOnWifi, mayRotateOfflineNow } from '../lib/power';
import { findTrack } from '../lib/trackLookup';
import {
  DAILY_OWN,
  MIN_LIBRARY,
  newSongsFor,
  pickOwn,
  pickSeeds,
  seededRng,
  spreadNew,
  WEEKLY_NEW,
  type OwnPool,
} from '../mixes/compose';
import { dayKey, weekKey } from '../mixes/dates';
import { createPreloader } from '../mixes/preload';
import { MIX_KINDS, type Mix, type MixKind, type MixStatus } from '../mixes/types';
import { isNative } from '../native/platform';
import { kvGet, kvSet } from '../offline/db';
import { filterYoutube } from '../similar/pick';
import { setProtectedSuggestions } from '../similar/protect';
import { MIX_TASTE_WEIGHT, rankCandidates, withNewArtists } from '../similar/rank';
import { youtubeCandidates } from '../similar/youtube';
import type { LocalTrack } from '../storage/types';
import { artistKey } from '../taste/score';
import type { Affinity } from '../taste/types';
import { canUseNetwork } from './connectivity';
import { useDownloads } from './downloads';
import { useLibrary } from './library';
import { homeKind } from './libraryCache';
import { usePlayer } from './player';
import { usePrefs } from './prefs';
import { useSimilar } from './similar';
import { loadAffinity } from './taste';
import { toast, useUi } from './ui';

/**
 * The daily and weekly mixes (Android). Their new songs are stored as suggestions of the similar
 * store, which is told here not to delete them.
 */

const STORE_KEY = 'mixes-v1';
const YOUTUBE_RETRY_MS = 30 * 60_000;
const DAILY_SEEDS = 5;
const DAILY_NEW_ARTISTS = 0.2;
const WEEKLY_SEEDS = 8;
const WEEKLY_NEW_ARTISTS = 0.4;
const LABEL = { daily: 'mixes.daily', weekly: 'mixes.weekly' } as const;

type Mixes = Partial<Record<MixKind, Mix>>;

interface MixesState {
  mixes: Mixes;
  status: Record<MixKind, MixStatus>;
  /** Saved mixes of the current home; call before useSimilar.init(). Never rejects. */
  load(): Promise<void>;
  /** Builds what is missing or out of date, then downloads ahead. */
  refresh(): Promise<void>;
  play(kind: MixKind, startId?: string | null): void;
  saveAsPlaylist(kind: MixKind): Promise<boolean>;
  setEnabled(on: boolean): Promise<void>;
}

/** One build: what it works with, and whether its result still applies. */
interface Run {
  tracks: LocalTrack[];
  affinity: Affinity | null;
  now: number;
  stale(): boolean;
}

/** Home the saved mixes were loaded for; null until `load()`. */
let loadedFor: { home: ReturnType<typeof homeKind> } | null = null;
/** Goes up when the mixes are reset: a build started before it is dropped. */
let epoch = 0;
let buildingEpoch: number | null = null;
let lastYoutubeFailAt = -Infinity;

const bothStatus = (status: MixStatus) => ({ daily: status, weekly: status });
const enabled = () => usePrefs.getState().mixesEnabled;
const throttled = () => Date.now() - lastYoutubeFailAt < YOUTUBE_RETRY_MS;

function setStatus(kind: MixKind, status: MixStatus) {
  useMixes.setState((s) => ({ status: { ...s.status, [kind]: status } }));
}

function save() {
  const value = { home: homeKind(), mixes: useMixes.getState().mixes };
  void kvSet(STORE_KEY, value).catch((err: unknown) => console.warn('Could not save mixes', err));
}

const cleanup = () =>
  useSimilar
    .getState()
    .cleanup()
    .catch((err: unknown) => console.warn('Could not clean old mix songs', err));

async function load() {
  loadedFor = null;
  const run = ++epoch;
  const home = homeKind();
  let saved: { home: typeof home; mixes?: Mixes } | undefined;
  let readFailed = false;
  try {
    saved = await kvGet(STORE_KEY);
  } catch (err) {
    console.warn('Could not read the saved mixes', err);
    readFailed = true;
  }
  if (run !== epoch || homeKind() !== home) return;
  const usable = enabled() && !!saved && saved.home === home;
  useMixes.setState({ mixes: (usable && saved?.mixes) || {}, status: bothStatus('idle') });
  loadedFor = { home };
  // What could not be read is not saved over: it may be readable next time.
  if (!usable && !readFailed) save();
}

function canRefresh(): boolean {
  if (!isNative || !enabled() || buildingEpoch === epoch) return false;
  if (!loadedFor || loadedFor.home !== homeKind() || !useSimilar.getState().ready) return false;
  const library = useLibrary.getState();
  return library.loaded && !library.loading && !library.error;
}

/** Too few songs: no mixes, and the ones there were go away. */
function dropSmall() {
  const had = Object.keys(useMixes.getState().mixes).length > 0;
  useMixes.setState({ mixes: {}, status: bothStatus('small') });
  if (!had) return;
  save();
  void cleanup();
}

/** YouTube songs new to the user for these seeds; null when the build no longer applies. */
async function findNew(
  run: Run,
  seeds: readonly LocalTrack[],
  count: number,
  share: number,
): Promise<RelatedVideo[] | 'offline' | 'failed' | null> {
  if (!canUseNetwork()) return 'offline';
  if (throttled()) return 'failed';
  const candidates = await youtubeCandidates(seeds, useI18n.getState().language, {
    maxSeeds: seeds.length,
    equalWeight: true,
  });
  if (run.stale()) return null;
  if (candidates === null) {
    lastYoutubeFailAt = Date.now();
    return 'failed';
  }
  const ranked = rankCandidates(candidates, run.affinity, MIX_TASTE_WEIGHT);
  const fresh = filterYoutube(ranked, useSimilar.getState().known(), Infinity);
  const artists = new Set(run.tracks.map((track) => artistKey(track.artist)));
  return withNewArtists(fresh, count, (author) => !artists.has(artistKey(author)), share);
}

/** Stores the new songs and the mix in one go, so that no cleanup can run in between. */
function commit(run: Run, mix: Mix, videos: readonly RelatedVideo[]) {
  if (run.stale()) return;
  const replaced = !!useMixes.getState().mixes[mix.kind];
  const newIds = useSimilar.getState().adopt(videos);
  const next: Mix = { ...mix, newIds, ids: spreadNew(mix.ids, newIds) };
  useMixes.setState((s) => ({ mixes: { ...s.mixes, [mix.kind]: next } }));
  setStatus(mix.kind, 'idle');
  save();
  if (replaced) void cleanup();
}

function poolFor(run: Run, seed: string, previousIds: readonly string[]): OwnPool {
  return {
    tracks: run.tracks,
    affinity: run.affinity,
    previousIds: new Set(previousIds),
    now: run.now,
    rng: seededRng(seed),
  };
}

async function buildDaily(run: Run) {
  const key = dayKey(run.now);
  const previous = useMixes.getState().mixes.daily;
  const sameDay = previous?.key === key;
  // Today's is done, or it lacks the new songs and there is no way to get them yet.
  if (sameDay && (!previous.pendingNew || !canUseNetwork() || throttled())) {
    return setStatus('daily', 'idle');
  }
  setStatus('daily', 'building');
  const pool = poolFor(run, `daily:${key}`, sameDay ? [] : (previous?.ids ?? []));
  // Completing today's mix keeps its own songs.
  const own = sameDay ? previous.ids : pickOwn(pool, DAILY_OWN);
  const seeds = pickSeeds(pool, DAILY_SEEDS);
  const found = await findNew(run, seeds, newSongsFor(own.length), DAILY_NEW_ARTISTS);
  if (found === null) return;
  const pendingNew = typeof found === 'string';
  const mix: Mix = { kind: 'daily', key, builtAt: run.now, ids: own, newIds: [], pendingNew };
  commit(run, mix, typeof found === 'string' ? [] : found);
}

async function buildWeekly(run: Run) {
  const key = weekKey(run.now);
  if (useMixes.getState().mixes.weekly?.key === key) return setStatus('weekly', 'idle');
  setStatus('weekly', 'building');
  const seeds = pickSeeds(poolFor(run, `weekly:${key}`, []), WEEKLY_SEEDS);
  const found = await findNew(run, seeds, WEEKLY_NEW, WEEKLY_NEW_ARTISTS);
  if (found === null) return;
  // Last week's mix stays until the new one can be made.
  if (found === 'offline') return setStatus('weekly', 'needsNetwork');
  if (found === 'failed') return setStatus('weekly', 'failed');
  if (!found.length) {
    lastYoutubeFailAt = Date.now();
    return setStatus('weekly', 'failed');
  }
  const mix: Mix = {
    kind: 'weekly',
    key,
    builtAt: run.now,
    ids: [],
    newIds: [],
    pendingNew: false,
  };
  commit(run, mix, found);
}

/** False when there is nothing to download afterwards. */
async function buildDue(): Promise<boolean> {
  const { tracks, order, playlists } = useLibrary.getState();
  const own = mainLibraryIds(order, tracks, playlists).map((id) => tracks[id]!);
  if (own.length < MIN_LIBRARY) {
    dropSmall();
    return false;
  }
  const started = epoch;
  const home = homeKind();
  const stale = () => started !== epoch || homeKind() !== home || !enabled();
  const now = Date.now();
  const affinity = await loadAffinity(now);
  const run: Run = { tracks: own, affinity, now, stale };
  if (!stale()) await buildDaily(run);
  if (!stale()) await buildWeekly(run);
  return !stale();
}

async function refresh() {
  if (!canRefresh()) return;
  const started = epoch;
  buildingEpoch = started;
  let download = false;
  try {
    download = await buildDue();
  } catch (err) {
    console.error('Could not build the mixes', err);
    for (const kind of MIX_KINDS) {
      if (useMixes.getState().status[kind] === 'building') setStatus(kind, 'failed');
    }
  } finally {
    if (buildingEpoch === started) buildingEpoch = null;
  }
  // Not awaited: the downloads can take minutes.
  if (download) void preloadAhead();
}

function missingAudio(): string[] {
  const { mixes } = useMixes.getState();
  const songs = useSimilar.getState().tracks;
  return MIX_KINDS.flatMap((kind) => mixes[kind]?.newIds ?? []).filter((id) => {
    const song = songs[id];
    return !!song && !song.locations.device;
  });
}

const preloadAhead = createPreloader({
  pending: missingAudio,
  enabled,
  onWifi: isOnWifi,
  online: canUseNetwork,
  userDownloading: () => useDownloads.getState().jobs.some(isActive),
  mayRunNow: () => mayRotateOfflineNow(usePlayer.getState().isPlaying),
  download: (id) => useSimilar.getState().preload(id),
});

function play(kind: MixKind, startId: string | null = null) {
  const mix = useMixes.getState().mixes[kind];
  const ids = mix?.ids.filter((id) => findTrack(id)) ?? [];
  if (!mix || !ids.length) return;
  useSimilar.getState().retryFailed(mix.newIds);
  const context = {
    label: t(LABEL[kind]),
    path: `/mix/${kind}`,
    cycleKey: `mix:${kind}:${mix.key}`,
  };
  usePlayer.getState().playTracks(ids, startId, { context });
}

/** Removes the playlist's own notice: the mix gives a single one that covers both things. */
function dismissPlaylistNotice(name: string) {
  const own = [t('toast.addedToPlaylist', { name }), t('toast.playlistCreated')];
  const { toasts, dismissToast } = useUi.getState();
  for (const notice of toasts) {
    if (own.includes(notice.message)) dismissToast(notice.id);
  }
}

async function savePlaylist(mix: Mix): Promise<boolean> {
  const { tracks, createPlaylist } = useLibrary.getState();
  const own = mix.ids.filter((id) => !mix.newIds.includes(id) && tracks[id]);
  const fresh = mix.newIds.flatMap((id) => {
    const song = useSimilar.getState().tracks[id];
    if (!song) return [];
    const { videoId, thumbnail } = song.suggestion;
    return [{ videoId, thumbnail, title: song.title, author: song.artist }];
  });
  const { language } = useI18n.getState();
  const date = new Date(mix.builtAt).toLocaleDateString(language, {
    day: 'numeric',
    month: 'short',
  });
  const name = t('mixes.saveName', { name: t(LABEL[mix.kind]), date });
  const playlist = await createPlaylist(name, own);
  if (!playlist) return false;
  if (!fresh.length) return true;
  dismissPlaylistNotice(playlist.name);
  const queued = await useDownloads
    .getState()
    .enqueue(fresh, { playlistId: playlist.id, quiet: true });
  // Nothing queued when the phone already had them all.
  toast(queued ? t('mixes.saved') : t('toast.playlistCreated'));
  return true;
}

async function saveAsPlaylist(kind: MixKind): Promise<boolean> {
  const mix = useMixes.getState().mixes[kind];
  if (!mix) return false;
  try {
    return await savePlaylist(mix);
  } catch (err) {
    console.error('Could not save the mix as a playlist', err);
    toast(t('toast.error'), 'error');
    return false;
  }
}

async function setEnabled(on: boolean) {
  usePrefs.getState().set({ mixesEnabled: on });
  if (on) return refresh();
  epoch++;
  useMixes.setState({ mixes: {}, status: bothStatus('idle') });
  save();
  await cleanup();
}

export const useMixes = create<MixesState>()(() => ({
  mixes: {},
  status: bothStatus('idle'),
  load,
  refresh,
  play,
  saveAsPlaylist,
  setEnabled,
}));

setProtectedSuggestions(
  () => new Set(Object.values(useMixes.getState().mixes).flatMap((mix) => mix.newIds)),
);
