import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import { t, useI18n } from '../i18n';
import { isOnWifi, mayDownloadMixNow, mixNetworkAllowed } from '../lib/power';
import { AskeNative } from '../native/askeNative';
import { filterYoutube } from '../similar/pick';
import { MIX_TASTE_WEIGHT, rankCandidates, withNewArtists } from '../similar/rank';
import { isSuggestionId } from '../similar/types';
import { youtubeCandidates } from '../similar/youtube';
import type { LocalTrack } from '../storage/types';
import { canUseNetwork } from '../stores/connectivity';
import { useDownloads } from '../stores/downloads';
import { useLibrary } from '../stores/library';
import { useOffline } from '../stores/offline';
import { usePlayer } from '../stores/player';
import { usePrefs } from '../stores/prefs';
import { useSimilar } from '../stores/similar';
import { toast, useUi } from '../stores/ui';
import { artistKey } from '../taste/score';
import type { Affinity } from '../taste/types';
import {
  DAILY_OWN,
  newSongsFor,
  pickOwn,
  pickSeeds,
  seededRng,
  WEEKLY_NEW,
  type OwnPool,
} from './compose';
import {
  currentKey,
  isComplete,
  isCurrent,
  MIN_SONGS,
  missingIds,
  nextKey,
  promote,
  withFailures,
  withoutGone,
  type AudioState,
} from './cycle';
import type { PreloadBlock } from './preload';
import { MIX_KINDS, type Mix, type MixKind, type MixStatus, type NextMix } from './types';

/**
 * What the mixes store works out from the rest of the app: the songs of the mix to come, what
 * their audio allows to show and download, and the playlist saved from one.
 */

const YOUTUBE_RETRY_MS = 30 * 60_000;
const MIN_FREE_BYTES = 500 * 1024 * 1024;
export const MIX_LABEL = { daily: 'mixes.daily', weekly: 'mixes.weekly' } as const;
const DAILY_SEEDS = 8;
const DAILY_NEW_ARTISTS = 0.2;
const WEEKLY_SEEDS = 8;
const WEEKLY_NEW_ARTISTS = 0.4;

let failedAt = -Infinity;

/** Nothing new is asked to YouTube for a while. */
export function holdOff() {
  failedAt = Date.now();
}

/** What one build works with, and whether its result still applies. */
export interface BuildContext {
  tracks: LocalTrack[];
  affinity: Affinity | null;
  now: number;
  stale(): boolean;
}

export interface Draft {
  key: string;
  own: string[];
  videos: RelatedVideo[];
}

/** Null when the build no longer applies. */
export type BuildResult = Draft | 'offline' | 'failed' | null;

function poolFor(ctx: BuildContext, seed: string, previousIds: readonly string[]): OwnPool {
  return {
    tracks: ctx.tracks,
    affinity: ctx.affinity,
    previousIds: new Set(previousIds),
    now: ctx.now,
    rng: seededRng(seed),
  };
}

/** YouTube songs new to the user for these seeds. */
async function findNew(
  ctx: BuildContext,
  seeds: readonly LocalTrack[],
  count: number,
  share: number,
): Promise<RelatedVideo[] | 'offline' | 'failed' | null> {
  if (!canUseNetwork()) return 'offline';
  if (Date.now() - failedAt < YOUTUBE_RETRY_MS) return 'failed';
  const candidates = await youtubeCandidates(seeds, useI18n.getState().language, {
    maxSeeds: seeds.length,
    equalWeight: true,
  });
  if (ctx.stale()) return null;
  if (candidates === null) {
    holdOff();
    return 'failed';
  }
  const ranked = rankCandidates(candidates, ctx.affinity, MIX_TASTE_WEIGHT);
  const fresh = filterYoutube(ranked, useSimilar.getState().known(), Infinity);
  const artists = new Set(ctx.tracks.map((track) => artistKey(track.artist)));
  return withNewArtists(fresh, count, (author) => !artists.has(artistKey(author)), share);
}

/** For today (or this week) if the visible mix is older, else for the next one. */
export async function buildMix(
  kind: MixKind,
  ctx: BuildContext,
  visible: Mix | undefined,
): Promise<BuildResult> {
  const daily = kind === 'daily';
  const key = isCurrent(visible, ctx.now) ? nextKey(kind, ctx.now) : currentKey(kind, ctx.now);
  const pool = poolFor(ctx, `${kind}:${key}`, daily ? (visible?.ids ?? []) : []);
  const own = daily ? pickOwn(pool, DAILY_OWN) : [];
  const seeds = pickSeeds(pool, daily ? DAILY_SEEDS : WEEKLY_SEEDS);
  const videos = await findNew(
    ctx,
    seeds,
    daily ? newSongsFor(own.length) : WEEKLY_NEW,
    daily ? DAILY_NEW_ARTISTS : WEEKLY_NEW_ARTISTS,
  );
  if (videos === null || typeof videos === 'string') return videos;
  if (own.length + videos.length < MIN_SONGS) {
    holdOff();
    return 'failed';
  }
  return { key, own, videos };
}

/** Why the next mix does not move forward; other preload results say nothing new. */
export const BLOCKED_STATUS: Partial<Record<PreloadBlock | 'broken' | 'done', MixStatus>> = {
  offline: 'needsNetwork',
  wifi: 'needsWifi',
  space: 'noSpace',
  broken: 'failed',
};

export function audioOf(id: string): AudioState {
  if (isSuggestionId(id)) {
    const song = useSimilar.getState().tracks[id];
    if (!song) return 'gone';
    return song.locations.device ? 'ready' : 'missing';
  }
  const track = useLibrary.getState().tracks[id];
  if (!track) return 'gone';
  return track.locations.device || useOffline.getState().entries[id] ? 'ready' : 'missing';
}

type Mixes = Partial<Record<MixKind, Mix>>;
type NextMixes = Partial<Record<MixKind, NextMix>>;
export type Progress = Partial<Record<MixKind, { done: number; total: number }>>;

/** The slot once the deleted songs are out of it; empty if too few are left. */
function pruned<T extends Mix>(mix: T | undefined): T | undefined {
  if (!mix) return undefined;
  const rest = withoutGone(mix, audioOf);
  return rest === mix || rest.ids.length >= MIN_SONGS ? rest : undefined;
}

/** Songs of the mixes without audio, most urgent first. */
export function missingByUrgency(mixes: Mixes, next: NextMixes): string[] {
  // A kind with nothing to show goes before getting ahead on the other one.
  const unseen = MIX_KINDS.filter((kind) => !mixes[kind]).map((kind) => next[kind]);
  const slots = [mixes.daily, mixes.weekly, ...unseen, next.daily, next.weekly];
  return [...new Set(slots.flatMap((mix) => (mix ? missingIds(mix, audioOf) : [])))];
}

/** The slots after these download failures; `dropped` are those left with too few songs. */
export function applyFailures<T extends Mix>(
  slots: Partial<Record<MixKind, T>>,
  ids: readonly string[],
) {
  const kept: Partial<Record<MixKind, T>> = {};
  const dropped: MixKind[] = [];
  for (const kind of MIX_KINDS) {
    const mix = slots[kind];
    if (!mix) continue;
    const counted = withFailures(mix, ids);
    if (counted === mix || counted.ids.length >= MIN_SONGS) kept[kind] = counted;
    else dropped.push(kind);
  }
  return { kept, dropped };
}

export function measure(next: NextMixes): Progress {
  const progress: Progress = {};
  for (const kind of MIX_KINDS) {
    const ids = next[kind]?.ids;
    if (!ids) continue;
    const done = ids.filter((id) => audioOf(id) === 'ready').length;
    progress[kind] = { done, total: ids.length };
  }
  return progress;
}

/** The two slots without deleted songs and with the complete next mixes shown (`shown`). */
export function arrange(mixes: Mixes, next: NextMixes, now: number) {
  const slots = { mixes: {} as Mixes, next: {} as NextMixes, shown: [] as MixKind[] };
  let changed = false;
  for (const kind of MIX_KINDS) {
    let visible = pruned(mixes[kind]);
    let waiting = pruned(next[kind]);
    if (waiting && !isCurrent(visible, now) && isComplete(waiting, audioOf)) {
      visible = promote(waiting, now);
      waiting = undefined;
      slots.shown.push(kind);
    }
    if (visible) slots.mixes[kind] = visible;
    if (waiting) slots.next[kind] = waiting;
    changed ||= visible !== mixes[kind] || waiting !== next[kind];
  }
  return { ...slots, changed };
}

async function lowOnSpace(): Promise<boolean> {
  try {
    return (await AskeNative.storageInfo()).freeBytes < MIN_FREE_BYTES;
  } catch (err) {
    console.warn('Could not read the free space', err);
    return false;
  }
}

/** Why nothing may be downloaded ahead right now. */
export async function preloadBlock(): Promise<PreloadBlock | null> {
  if (!usePrefs.getState().mixesEnabled) return 'off';
  if (!canUseNetwork()) return 'offline';
  if (!mixNetworkAllowed(isOnWifi(), usePrefs.getState().mixesOnMobileData)) return 'wifi';
  if (await lowOnSpace()) return 'space';
  return (await mayDownloadMixNow(usePlayer.getState().isPlaying)) ? null : 'power';
}

/** Removes the playlist's own notice: the mix gives a single one that covers both things. */
function dismissPlaylistNotice(name: string) {
  const own = [t('toast.addedToPlaylist', { name }), t('toast.playlistCreated')];
  const { toasts, dismissToast } = useUi.getState();
  for (const notice of toasts) {
    if (own.includes(notice.message)) dismissToast(notice.id);
  }
}

export async function savePlaylist(mix: Mix): Promise<boolean> {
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
  const name = t('mixes.saveName', { name: t(MIX_LABEL[mix.kind]), date });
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
