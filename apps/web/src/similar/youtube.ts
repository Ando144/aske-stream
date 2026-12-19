import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import { withTimeout } from '../lib/timeout';
import { relatedOnPhone, searchOnPhone } from '../native/downloader';
import type { LocalTrack } from '../storage/types';

const MAX_SEEDS = 3;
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

/** 1st of each list, then 2nd of each, and so on. */
function byTurns(lists: readonly RelatedVideo[][]): RelatedVideo[] {
  const out: RelatedVideo[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) for (const list of lists) if (list[i]) out.push(list[i]!);
  return out;
}

/**
 * Songs YouTube suggests after up to 3 seeds, mixed by turns.
 * `null` when every call failed (so the user can be told), `[]` when YouTube had nothing.
 */
export async function youtubeCandidates(
  seeds: readonly LocalTrack[],
  lang: string,
): Promise<RelatedVideo[] | null> {
  const picked = seeds.slice(0, MAX_SEEDS);
  if (!picked.length) return [];
  const settled = await Promise.allSettled(picked.map((s) => relatedOf(s, lang)));
  const ok = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!ok.length) {
    console.warn('Related songs failed', settled);
    return null;
  }
  return byTurns(ok);
}
