import type { Track } from '@aske/shared';
import { isVideoId } from '@aske/shared/hub';

// Unofficial YouTube endpoint: the 50-video cap is observed behaviour, not documented.
export const WATCH_VIDEOS_MAX = 50;

export interface WatchLinks {
  links: { url: string; from: number; to: number }[];
  withoutId: number;
  duplicates: number;
}

function videoIdOf(track: Track | undefined): string | null {
  if (track?.source !== 'youtube' || !track.sourceRef) return null;
  return isVideoId(track.sourceRef) ? track.sourceRef : null;
}

/** One «watch these videos» link per block of 50, without repeats or invalid ids. */
export function watchLinksForIds(videoIds: readonly string[]): WatchLinks['links'] {
  const unique = [...new Set(videoIds.filter(isVideoId))];
  const links: WatchLinks['links'] = [];
  for (let start = 0; start < unique.length; start += WATCH_VIDEOS_MAX) {
    const block = unique.slice(start, start + WATCH_VIDEOS_MAX);
    links.push({
      url: `https://www.youtube.com/watch_videos?video_ids=${block.join(',')}`,
      from: start + 1,
      to: start + block.length,
    });
  }
  return links;
}

export function watchVideosLinks(
  trackIds: readonly string[],
  tracks: Readonly<Record<string, Track>>,
): WatchLinks {
  const known = trackIds.map((id) => videoIdOf(tracks[id])).filter((id) => id !== null);
  return {
    links: watchLinksForIds(known),
    withoutId: trackIds.length - known.length,
    duplicates: known.length - new Set(known).size,
  };
}
