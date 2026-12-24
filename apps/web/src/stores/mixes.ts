import { create } from 'zustand';
import { t, useI18n } from '../i18n';
import { mainLibraryIds } from '../lib/mainLibrary';
import { findTrack } from '../lib/trackLookup';
import {
  arrange,
  BLOCKED_STATUS,
  buildMix,
  holdOff,
  measure,
  MIX_LABEL,
  missingByUrgency,
  preloadBlock,
  savePlaylist,
  type BuildContext,
  type Draft,
  type Progress,
} from '../mixes/build';
import { MIN_LIBRARY, spreadNew } from '../mixes/compose';
import { fromV1, keptDoubts, MIN_SONGS, shouldPrepare, withFailures } from '../mixes/cycle';
import { createPreloader, type PreloadBlock } from '../mixes/preload';
import {
  MIX_KINDS,
  type Doubts,
  type Mix,
  type MixKind,
  type MixStatus,
  type NextMix,
} from '../mixes/types';
import { isNative } from '../native/platform';
import { kvGet, kvSet } from '../offline/db';
import { setProtectedSuggestions } from '../similar/protect';
import { isSuggestionId } from '../similar/types';
import type { WaitOutcome } from '../similar/wait';
import { useLibrary } from './library';
import { homeKind } from './libraryCache';
import { useOffline } from './offline';
import { usePlayer } from './player';
import { usePrefs } from './prefs';
import { useSimilar } from './similar';
import { loadAffinity } from './taste';
import { toast } from './ui';

/**
 * The daily and weekly mixes (Android). Each has two slots: the visible one and the next one,
 * shown only once all its audio is on the phone. Their new songs are stored as suggestions of the
 * similar store, which is told here not to delete them.
 */

const STORE_KEY = 'mixes-v2';
/** The 0.23 one, read once. */
const OLD_STORE_KEY = 'mixes-v1';

type Mixes = Partial<Record<MixKind, Mix>>;
type NextMixes = Partial<Record<MixKind, NextMix>>;

interface MixesState {
  mixes: Mixes;
  next: NextMixes;
  progress: Progress;
  status: Record<MixKind, MixStatus>;
  /** Saved mixes of the current home; call before useSimilar.init(). Never rejects. */
  load(): Promise<void>;
  /** Shows what is ready, prepares what comes next and downloads it ahead. */
  refresh(): Promise<void>;
  play(kind: MixKind, startId?: string | null): void;
  saveAsPlaylist(kind: MixKind): Promise<boolean>;
  setEnabled(on: boolean): Promise<void>;
}

/** Home the saved mixes were loaded for; null until `load()`. */
let loadedFor: { home: ReturnType<typeof homeKind> } | null = null;
/** Goes up when the mixes are reset: work started before it is dropped. */
let epoch = 0;
let refreshing: { epoch: number; again: boolean } | null = null;
let downloading: { again: boolean } | null = null;
/** The 0.23 data is still there, to be cleared once the new one is saved. */
let clearOld = false;
/** Songs whose failures are still in doubt, saved with the mixes. */
let doubts: Doubts = {};

const bothStatus = (status: MixStatus) => ({ daily: status, weekly: status });
const enabled = () => usePrefs.getState().mixesEnabled;
const warn = (what: string) => (err: unknown) => console.warn(what, err);

function setStatus(kind: MixKind, status: MixStatus) {
  useMixes.setState((s) => ({ status: { ...s.status, [kind]: status } }));
}

async function write() {
  const { mixes, next } = useMixes.getState();
  doubts = keptDoubts(doubts, allMixes());
  await kvSet(STORE_KEY, { home: homeKind(), mixes, next, doubts });
  if (!clearOld) return;
  await kvSet(OLD_STORE_KEY, null);
  clearOld = false;
}

const save = () => void write().catch(warn('Could not save mixes'));

const allMixes = (): Mix[] => {
  const { mixes, next } = useMixes.getState();
  return [...Object.values(mixes), ...Object.values(next)];
};

/** Lets go of the songs no mix needs, except those of the list that is playing. */
async function releaseSongs() {
  const { ready, entries, syncMixSongs } = useOffline.getState();
  if (!ready) return;
  const playing = usePlayer.getState().original.filter((id) => entries[id]?.mode === 'mix');
  const keep = new Set([...allMixes().flatMap((mix) => mix.ids), ...playing]);
  await syncMixSongs(keep).catch(warn('Could not release old mix songs'));
}

async function housekeep() {
  await releaseSongs();
  await useSimilar.getState().cleanup().catch(warn('Could not clean old mix songs'));
}

/** Drops deleted songs and shows the next mixes that are complete; true if a slot changed. */
function tidy(): boolean {
  const { mixes, next } = useMixes.getState();
  const slots = arrange(mixes, next, Date.now());
  for (const kind of slots.shown) setStatus(kind, 'idle');
  useMixes.setState({
    ...(slots.changed && { mixes: slots.mixes, next: slots.next }),
    progress: measure(slots.next),
  });
  if (slots.changed) save();
  return slots.changed;
}

async function load() {
  loadedFor = null;
  clearOld = false;
  const run = ++epoch;
  const home = homeKind();
  type Saved = { home: typeof home; mixes?: Mixes; next?: NextMixes; doubts?: unknown };
  let saved: Saved | undefined;
  let old: Saved | null | undefined;
  let readFailed = false;
  try {
    saved = await kvGet<Saved>(STORE_KEY);
    if (!saved) old = await kvGet<Saved | null>(OLD_STORE_KEY);
  } catch (err) {
    console.warn('Could not read the saved mixes', err);
    readFailed = true;
  }
  if (run !== epoch || homeKind() !== home) return;
  const usable = enabled() && saved?.home === home;
  const migrated = enabled() && old?.home === home ? fromV1(old, Date.now()) : {};
  useMixes.setState({
    mixes: (usable && saved?.mixes) || {},
    next: (usable && saved?.next) || migrated,
    progress: {},
    status: bothStatus('idle'),
  });
  doubts = keptDoubts(usable && saved?.doubts, allMixes());
  loadedFor = { home };
  clearOld = !!old;
  // What could not be read is not saved over: it may be readable next time.
  if (!usable && !readFailed) save();
}

const isLoaded = () => !!loadedFor && loadedFor.home === homeKind();

function canRefresh(): boolean {
  if (!isNative || !enabled() || !isLoaded()) return false;
  if (!useSimilar.getState().ready || !useOffline.getState().ready) return false;
  const library = useLibrary.getState();
  return library.loaded && !library.loading && !library.error;
}

/** Too few songs: no mixes, and the ones there were go away. */
async function dropSmall() {
  const had = allMixes().length > 0;
  useMixes.setState({ mixes: {}, next: {}, progress: {}, status: bothStatus('small') });
  if (!had) return;
  save();
  await housekeep();
}

/** Stores the new songs and the mix in one go, so that no cleanup can run in between. */
function commit(kind: MixKind, draft: Draft, now: number) {
  const newIds = useSimilar.getState().adopt(draft.videos);
  const ids = spreadNew(draft.own, newIds);
  const mix: NextMix = { kind, key: draft.key, builtAt: now, ids, newIds, fails: {} };
  useMixes.setState((s) => ({ next: { ...s.next, [kind]: mix } }));
  useMixes.setState((s) => ({ progress: measure(s.next) }));
  setStatus(kind, 'downloading');
  save();
}

async function prepareOne(kind: MixKind, ctx: BuildContext) {
  const { mixes, next } = useMixes.getState();
  if (next[kind]) return;
  if (!shouldPrepare(kind, mixes[kind], ctx.now)) return setStatus(kind, 'idle');
  setStatus(kind, 'building');
  const result = await buildMix(kind, ctx, mixes[kind]);
  if (result === null || ctx.stale()) return;
  if (result === 'offline') return setStatus(kind, 'needsNetwork');
  if (result === 'failed') return setStatus(kind, 'failed');
  commit(kind, result, ctx.now);
}

async function prepare(tracks: BuildContext['tracks']) {
  const started = epoch;
  const home = homeKind();
  const stale = () => started !== epoch || homeKind() !== home || !enabled();
  const now = Date.now();
  const ctx: BuildContext = { tracks, affinity: await loadAffinity(now), now, stale };
  for (const kind of MIX_KINDS) {
    if (!stale()) await prepareOne(kind, ctx);
  }
}

async function update() {
  const started = epoch;
  const { tracks, order, playlists } = useLibrary.getState();
  const own = mainLibraryIds(order, tracks, playlists).map((id) => tracks[id]!);
  if (own.length < MIN_LIBRARY) return dropSmall();
  // Before anything that needs the network: a complete mix shows at once.
  tidy();
  await housekeep();
  if (started !== epoch) return;
  try {
    await prepare(own);
  } catch (err) {
    console.error('Could not build the mixes', err);
    for (const kind of MIX_KINDS) {
      if (useMixes.getState().status[kind] === 'building') setStatus(kind, 'failed');
    }
  }
  if (started !== epoch || !canRefresh()) return;
  tidy();
  await housekeep();
  // Not awaited: the downloads can take minutes.
  downloadAhead();
}

/** A call during a run makes it go round once more, so that nothing is done twice at once. */
async function refresh() {
  if (!canRefresh()) {
    if (isNative && !enabled() && isLoaded()) await releaseSongs();
    return;
  }
  if (refreshing?.epoch === epoch) {
    refreshing.again = true;
    return;
  }
  const run = { epoch, again: false };
  refreshing = run;
  try {
    do {
      run.again = false;
      await update();
    } while (run.again && run.epoch === epoch && canRefresh());
  } catch (err) {
    console.error('Could not refresh the mixes', err);
  } finally {
    if (refreshing === run) refreshing = null;
  }
}

function missingSongs(): string[] {
  if (!enabled() || !isLoaded()) return [];
  const { mixes, next } = useMixes.getState();
  return missingByUrgency(mixes, next);
}

async function downloadSong(id: string): Promise<WaitOutcome> {
  for (const kind of MIX_KINDS) {
    if (useMixes.getState().next[kind]) setStatus(kind, 'downloading');
  }
  if (isSuggestionId(id)) return useSimilar.getState().preload(id);
  return (await useOffline.getState().downloadForMix(id)) ? 'ready' : 'failed';
}

/** After a download: progress, and the following mix if one has just been shown. */
function advance() {
  if (canRefresh() && tidy()) void refresh();
}

/** A next mix left with too few songs is thrown away and made again later. */
function countFailures(ids: readonly string[]) {
  // While another home is loading, what is in memory is not its own.
  if (!isLoaded()) return;
  const next = { ...useMixes.getState().next };
  for (const kind of MIX_KINDS) {
    const mix = next[kind];
    if (!mix) continue;
    const counted = withFailures(mix, ids);
    if (counted.ids.length >= MIN_SONGS) next[kind] = counted;
    else {
      delete next[kind];
      holdOff();
      setStatus(kind, 'failed');
    }
  }
  useMixes.setState({ next, progress: measure(next) });
  save();
  void refresh();
}

function setDoubts(changed: Doubts) {
  // While another home is loading, what is in memory is not its own.
  if (!isLoaded()) return;
  doubts = changed;
  save();
}

const preload = createPreloader({
  pending: missingSongs,
  blocked: preloadBlock,
  download: downloadSong,
  onSettled: advance,
  onFailed: countFailures,
  doubts: () => doubts,
  setDoubts,
  now: () => Date.now(),
});

function explain(result: PreloadBlock | 'broken' | 'done') {
  const status = BLOCKED_STATUS[result];
  if (!status) return;
  for (const kind of MIX_KINDS) {
    if (useMixes.getState().next[kind]) setStatus(kind, status);
  }
}

/** A call while a pass is ending would be lost with it: it gets another pass. */
function downloadAhead() {
  if (downloading) {
    downloading.again = true;
    return;
  }
  const run = { again: false };
  downloading = run;
  void preload()
    .then(explain)
    .catch(warn('Could not download the mixes ahead'))
    .finally(() => {
      downloading = null;
      if (run.again) downloadAhead();
    });
}

function play(kind: MixKind, startId: string | null = null) {
  const mix = useMixes.getState().mixes[kind];
  const ids = mix?.ids.filter((id) => findTrack(id)) ?? [];
  if (!mix || !ids.length) return;
  useSimilar.getState().retryFailed(mix.newIds);
  const context = {
    label: t(MIX_LABEL[kind]),
    path: `/mix/${kind}`,
    cycleKey: `mix:${kind}:${mix.key}`,
  };
  usePlayer.getState().playTracks(ids, startId, { context });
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
  useMixes.setState({ mixes: {}, next: {}, progress: {}, status: bothStatus('idle') });
  save();
  await housekeep();
}

export const useMixes = create<MixesState>()(() => ({
  mixes: {},
  next: {},
  progress: {},
  status: bothStatus('idle'),
  load,
  refresh,
  play,
  saveAsPlaylist,
  setEnabled,
}));

setProtectedSuggestions(() => new Set(allMixes().flatMap((mix) => mix.newIds)));
