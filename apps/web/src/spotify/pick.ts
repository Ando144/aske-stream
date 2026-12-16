import { sourceTrackKey } from '@aske/shared/spotify/text';
import type { SourceTrack } from '@aske/shared/spotify/types';
import type { ReadPlaylist } from './source';

/** All tracks of the read parts, in order; checkbox indexes refer to this list. */
export function flattenTracks(items: readonly ReadPlaylist[]): SourceTrack[] {
  return items.flatMap((item) => item.playlist.tracks);
}

/** Keeps only the selected indexes of the flat list and reports the keys of the rest. */
export function pickTracks(
  items: readonly ReadPlaylist[],
  selected: ReadonlySet<number>,
): { items: ReadPlaylist[]; skippedKeys: string[] } {
  const skipped = new Set<string>();
  let index = 0;
  const picked = items.map((item) => {
    const tracks = item.playlist.tracks.filter((track) => {
      const keep = selected.has(index++);
      if (!keep) skipped.add(sourceTrackKey(track));
      return keep;
    });
    return { ...item, playlist: { ...item.playlist, tracks } };
  });
  return {
    items: picked.filter((item) => item.playlist.tracks.length > 0),
    skippedKeys: [...skipped],
  };
}

export type PickAction = 'import' | 'dismiss' | 'none';

/** Unchecking every new song while merging still has an effect: they stop being offered. */
export function pickAction(selectedCount: number, merging: boolean): PickAction {
  if (selectedCount > 0) return 'import';
  return merging ? 'dismiss' : 'none';
}
