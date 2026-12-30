import { SUGGESTION_PREFIX, isSuggestionId } from '../similar/types';
import type { LocalTrack } from '../storage/types';

/** Library YouTube songs by video id, one index per `tracks` object. */
const cache = new WeakMap<Record<string, LocalTrack>, Map<string, LocalTrack>>();

function videoIndex(tracks: Record<string, LocalTrack>): Map<string, LocalTrack> {
  const cached = cache.get(tracks);
  if (cached) return cached;
  const index = new Map<string, LocalTrack>();
  for (const track of Object.values(tracks)) {
    if (track.source === 'youtube' && track.sourceRef) index.set(track.sourceRef, track);
  }
  cache.set(tracks, index);
  return index;
}

/** The library song saved from a suggestion; undefined for any other id. */
export function savedCopyOf(
  id: string | null | undefined,
  tracks: Record<string, LocalTrack>,
): LocalTrack | undefined {
  if (!id || !isSuggestionId(id)) return undefined;
  return videoIndex(tracks).get(id.slice(SUGGESTION_PREFIX.length));
}
