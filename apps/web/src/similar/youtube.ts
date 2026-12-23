import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import { withTimeout } from '../lib/timeout';
import { relatedOnPhone, searchOnPhone } from '../native/downloader';
import type { LocalTrack } from '../storage/types';

const MAX_SEEDS = 4;
/** Requests sent to YouTube at the same time. */
const BATCH = 3;
const SECONDARY_WEIGHT = 0.5;
const RELATED_TIMEOUT_MS = 15_000;

/** The YouTube id of a seed: its own for YouTube songs, else the first search result. */
async function videoIdOf(track: LocalTrack, lang: string): Promise<string | null> {
  if (track.source === 'youtube' && track.sourceRef) return track.sourceRef;
  const page = await searchOnPhone(`${track.artist} ${track.title}`.trim(), 'songs', lang);
  return page.results.find((r) => r.kind === 'video')?.id ?? null;
}

async function relatedOf(track: LocalTrack, lang: string): Promise<RelatedVideo[]> {
  const videoId = await videoIdOf(track, lang);
  if (!videoId) return [];
  return withTimeout(relatedOnPhone(videoId, lang), RELATED_TIMEOUT_MS);
}

export interface Candidate extends RelatedVideo {
  /** Above 0; higher is closer to the seeds. */
  relation: number;
}

async function settledInBatches(seeds: readonly LocalTrack[], lang: string) {
  const settled: PromiseSettledResult<RelatedVideo[]>[] = [];
  for (let i = 0; i < seeds.length; i += BATCH) {
    const batch = seeds.slice(i, i + BATCH);
    settled.push(...(await Promise.allSettled(batch.map((s) => relatedOf(s, lang)))));
  }
  return settled;
}

/**
 * Each video once, scored by the seeds that suggest it and how high. Lists are read by turns
 * (1st of each, then 2nd of each…), which decides the order of equal scores.
 */
function scored(lists: readonly RelatedVideo[][], weights: readonly number[]): Candidate[] {
  const found = new Map<string, Candidate>();
  const counted = lists.map(() => new Set<string>());
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let pos = 0; pos < longest; pos++) {
    lists.forEach((list, seed) => {
      const video = list[pos];
      if (!video || counted[seed]!.has(video.id)) return;
      counted[seed]!.add(video.id);
      const entry = found.get(video.id) ?? { ...video, relation: 0 };
      entry.relation += (weights[seed]! * 10) / (10 + pos);
      found.set(video.id, entry);
    });
  }
  return [...found.values()].sort((a, b) => b.relation - a.relation);
}

/**
 * Songs YouTube suggests after the seeds, closest first. The first seed weighs double unless
 * `equalWeight`. `null` when every call failed (so the user can be told), `[]` when YouTube
 * had nothing.
 */
export async function youtubeCandidates(
  seeds: readonly LocalTrack[],
  lang: string,
  opts: { maxSeeds?: number; equalWeight?: boolean } = {},
): Promise<Candidate[] | null> {
  const picked = seeds.slice(0, opts.maxSeeds ?? MAX_SEEDS);
  if (!picked.length) return [];
  const settled = await settledInBatches(picked, lang);
  if (settled.every((r) => r.status === 'rejected')) {
    console.warn('Related songs failed', settled);
    return null;
  }
  const lists = settled.map((r) => (r.status === 'fulfilled' ? r.value : []));
  const weights = picked.map((_, i) => (i === 0 || opts.equalWeight ? 1 : SECONDARY_WEIGHT));
  return scored(lists, weights);
}
