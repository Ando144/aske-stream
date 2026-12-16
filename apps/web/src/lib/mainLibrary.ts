import type { Playlist } from '@aske/shared';
import type { LocalTrack } from '../storage/types';

/**
 * Songs that stay out of the main library: in at least one hidden playlist, in no normal one
 * and not liked («Me gusta» counts as a normal playlist).
 */
export function hiddenTrackIds(
  playlists: readonly Playlist[],
  isLiked: (id: string) => boolean,
): Set<string> {
  const hidden = new Set<string>();
  for (const pl of playlists) {
    if (pl.hiddenFromLibrary) for (const id of pl.trackIds) if (!isLiked(id)) hidden.add(id);
  }
  if (!hidden.size) return hidden;
  for (const pl of playlists) {
    if (!pl.hiddenFromLibrary) for (const id of pl.trackIds) hidden.delete(id);
  }
  return hidden;
}

export function mainLibraryIds(
  order: readonly string[],
  tracks: Record<string, LocalTrack>,
  playlists: readonly Playlist[],
): string[] {
  const hidden = hiddenTrackIds(playlists, (id) => tracks[id]?.likedAt != null);
  return order.filter((id) => {
    const track = tracks[id];
    return !!track && track.kind !== 'podcast' && !hidden.has(id);
  });
}
