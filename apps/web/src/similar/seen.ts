import type { SongLike } from './dedupe';

export interface SeenEntry {
  title: string;
  artist: string;
  at: number;
}

/** Suggested songs that already played, by YouTube video id. */
export type SeenMap = Record<string, SeenEntry>;

export const SEEN_MAX = 500;

/** Adds one song and keeps only the SEEN_MAX most recent ones. */
export function addSeen(seen: SeenMap, videoId: string, entry: SeenEntry): SeenMap {
  const next = { ...seen, [videoId]: entry };
  const ids = Object.keys(next);
  if (ids.length <= SEEN_MAX) return next;
  const keep = ids.sort((a, b) => next[b]!.at - next[a]!.at).slice(0, SEEN_MAX);
  return Object.fromEntries(keep.map((id) => [id, next[id]!]));
}

/** The seen songs as input for `knownSongs`. */
export function seenAsSongs(seen: SeenMap): SongLike[] {
  return Object.entries(seen).map(([id, e]) => ({
    title: e.title,
    artist: e.artist,
    sourceRef: id,
  }));
}
