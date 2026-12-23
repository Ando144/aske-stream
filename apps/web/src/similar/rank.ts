import type { Affinity } from '../taste/types';
import type { Candidate } from './youtube';

export const SIMILAR_TASTE_WEIGHT = 0.5;
export const MIX_TASTE_WEIGHT = 1;

/** Reorders by closeness times taste; adds and drops nothing. Stable on ties. */
export function rankCandidates(
  candidates: readonly Candidate[],
  affinity: Affinity | null,
  tasteWeight: number,
): Candidate[] {
  if (!affinity) return [...candidates];
  return candidates
    .map((c) => ({
      candidate: c,
      score: c.relation * (1 + tasteWeight * affinity({ title: c.title, artist: c.author })),
    }))
    .sort((a, b) => b.score - a.score)
    .map((s) => s.candidate);
}

/**
 * The first `limit` videos, with at least `share` of them by new artists when there are enough:
 * the missing ones take the place of the last known ones. Keeps the relative order.
 */
export function withNewArtists<T extends { author: string }>(
  videos: readonly T[],
  limit: number,
  isNewArtist: (author: string) => boolean,
  share: number,
): T[] {
  const head = videos.slice(0, limit);
  const isNew = (v: T) => isNewArtist(v.author);
  // The epsilon keeps float noise (35 * 0.2 = 7.000000000000001) from asking for one more.
  const missing = Math.ceil(limit * share - 1e-9) - head.filter(isNew).length;
  if (missing <= 0) return head;
  const extra = videos.slice(limit).filter(isNew).slice(0, missing);
  let drop = extra.length;
  for (let i = head.length - 1; i >= 0 && drop > 0; i--) {
    if (isNew(head[i]!)) continue;
    head.splice(i, 1);
    drop--;
  }
  return [...head, ...extra];
}
