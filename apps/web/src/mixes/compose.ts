import type { LocalTrack } from '../storage/types';
import { artistKey } from '../taste/score';
import type { Affinity } from '../taste/types';

export const MIN_LIBRARY = 5;
export const DAILY_OWN = 20;
export const DAILY_NEW = 5;
export const WEEKLY_NEW = 15;

const MAX_PER_ARTIST = 3;
const RECENT_MS = 30 * 86_400_000;
const AFFINITY_WEIGHT = 1.5;
const LIKED_BONUS = 0.5;
const RECENT_BONUS = 0.2;
const RANDOM_WEIGHT = 0.6;
const PREVIOUS_PENALTY = 0.5;

/** Small stable generator (FNV-1a hash into mulberry32): a given day always gives the same mix. */
export function seededRng(key: string): () => number {
  let state = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    state = Math.imul(state ^ key.charCodeAt(i), 0x01000193);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export interface OwnPool {
  tracks: readonly LocalTrack[];
  affinity: Affinity | null;
  previousIds: ReadonlySet<string>;
  now: number;
  rng: () => number;
}

function score(track: LocalTrack, { affinity, previousIds, now, rng }: OwnPool): number {
  let total = AFFINITY_WEIGHT * (affinity?.(track) ?? 0) + RANDOM_WEIGHT * rng();
  if (track.likedAt != null) total += LIKED_BONUS;
  if (now - track.createdAt <= RECENT_MS) total += RECENT_BONUS;
  if (previousIds.has(track.id)) total -= PREVIOUS_PENALTY;
  return total;
}

/** Music only, best first. */
function ranked(pool: OwnPool): LocalTrack[] {
  // Sorted by id before drawing numbers, so the order of the library does not matter.
  return pool.tracks
    .filter((track) => track.kind !== 'podcast')
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((track) => ({ track, value: score(track, pool) }))
    .sort((a, b) => b.value - a.value)
    .map(({ track }) => track);
}

function capPerArtist(tracks: readonly LocalTrack[], max: number): LocalTrack[] {
  const counts = new Map<string, number>();
  return tracks.filter((track) => {
    const artist = artistKey(track.artist);
    // An unknown artist says nothing about two songs being by the same one.
    if (!artist) return true;
    const count = (counts.get(artist) ?? 0) + 1;
    counts.set(artist, count);
    return count <= max;
  });
}

export function pickOwn(pool: OwnPool, limit: number): string[] {
  const all = ranked(pool);
  const capped = capPerArtist(all, MAX_PER_ARTIST);
  const chosen = new Set(capped);
  // The cap gives way only when there is not enough variety to reach the limit.
  const rest = all.filter((track) => !chosen.has(track));
  return [...capped, ...rest].slice(0, limit).map((track) => track.id);
}

/** One per artist. */
export function pickSeeds(pool: OwnPool, count: number): LocalTrack[] {
  return capPerArtist(ranked(pool), 1).slice(0, count);
}

export function newSongsFor(ownCount: number): number {
  return Math.min(DAILY_NEW, Math.floor(ownCount / 2));
}

/** Spreads the new songs evenly among the own ones; the first one is always own. */
export function spreadNew(own: readonly string[], fresh: readonly string[]): string[] {
  if (own.length === 0) return [...fresh];
  const step = own.length / (fresh.length + 1);
  const out: string[] = [];
  let next = 0;
  own.forEach((id, index) => {
    out.push(id);
    while (next < fresh.length && Math.ceil((next + 1) * step) <= index + 1) {
      out.push(fresh[next++]!);
    }
  });
  return [...out, ...fresh.slice(next)];
}
