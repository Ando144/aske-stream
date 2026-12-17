import { normalizeText } from '@aske/shared/spotify/text';
import { onlyNewTracks, type PlaylistOrigin } from './origins';
import type { ReadPlaylist } from './source';

const PART_NAME = /^(.+) · (\d+)$/;

function baseOf(name: string): string {
  return normalizeText(PART_NAME.exec(name)?.[1] ?? name);
}

function partOf(name: string): number {
  return Number(PART_NAME.exec(name)?.[2] ?? 1);
}

export interface RefreshPlan {
  playlistId: string;
  items: ReadPlaylist[];
}

/**
 * Songs move between parts as a split playlist grows, so all its parts are compared at once
 * against what every part already handled, and the new ones go to the last part (the one with
 * room). Earlier parts without an origin are left out: the user chose not to import them.
 */
export function planRefresh(
  items: readonly ReadPlaylist[],
  origin: PlaylistOrigin,
  existing: readonly PlaylistOrigin[],
): RefreshPlan {
  const base = baseOf(origin.sourceName);
  const parts = items.filter(
    (i) => PART_NAME.test(i.playlist.name) && baseOf(i.playlist.name) === base,
  );
  if (parts.length < 2) {
    const name = normalizeText(origin.sourceName);
    const match = items.find((i) => normalizeText(i.playlist.name) === name) ?? items[0];
    return withNewTracks(origin, match ? [match] : [], origin);
  }
  const siblings = existing
    .filter((o) => o.sourceUrl === origin.sourceUrl && baseOf(o.sourceName) === base)
    .sort((a, b) => partOf(a.sourceName) - partOf(b.sourceName));
  const target = siblings.at(-1) ?? origin;
  const imported = new Set(siblings.map((o) => partOf(o.sourceName)));
  const wanted = parts.filter((i) => {
    const n = partOf(i.playlist.name);
    return imported.has(n) || n > partOf(target.sourceName);
  });
  const handledKeys = siblings.flatMap((o) => o.handledKeys);
  return withNewTracks(target, wanted, { ...target, handledKeys });
}

function withNewTracks(
  target: PlaylistOrigin,
  items: readonly ReadPlaylist[],
  handled: PlaylistOrigin,
): RefreshPlan {
  const first = items[0];
  if (!first) return { playlistId: target.playlistId, items: [] };
  const merged = {
    ...first.playlist,
    // The name is stored again as the origin's: it must stay the one of the target part.
    name: items.length > 1 ? target.sourceName : first.playlist.name,
    tracks: items.flatMap((i) => i.playlist.tracks),
  };
  const playlist = onlyNewTracks(merged, handled);
  return {
    playlistId: target.playlistId,
    items: playlist.tracks.length ? [{ ...first, playlist }] : [],
  };
}
