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

export function watchVideosLinks(
  trackIds: readonly string[],
  tracks: Readonly<Record<string, Track>>,
): WatchLinks {
  const known = trackIds.map((id) => videoIdOf(tracks[id])).filter((id) => id !== null);
  const unique = [...new Set(known)];
  const links: WatchLinks['links'] = [];
  for (let start = 0; start < unique.length; start += WATCH_VIDEOS_MAX) {
    const block = unique.slice(start, start + WATCH_VIDEOS_MAX);
    links.push({
      url: `https://www.youtube.com/watch_videos?video_ids=${block.join(',')}`,
      from: start + 1,
      to: start + block.length,
    });
  }
  return {
    links,
    withoutId: trackIds.length - known.length,
    duplicates: known.length - unique.length,
  };
}
