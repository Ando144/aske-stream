import type { JobStatus } from '../downloads/types';
import type { PlayContext } from '../player/types';

export type KeepStatus = 'none' | 'saving' | 'saved';

const ON_ITS_WAY: ReadonlySet<JobStatus> = new Set([
  'queued',
  'downloading',
  'downloaded',
  'saving',
]);

/** State of the bookmark of a suggested song. */
export function keepStatusOf(o: {
  videoId: string;
  saved: boolean;
  sending: boolean;
  jobs: readonly { videoId: string; status: JobStatus }[];
}): KeepStatus {
  if (o.saved) return 'saved';
  if (o.sending) return 'saving';
  const active = o.jobs.some((j) => j.videoId === o.videoId && ON_ITS_WAY.has(j.status));
  return active ? 'saving' : 'none';
}

const PLAYLIST_PATH = '/playlist/';

/** The playlist being played, if it still exists. */
export function playingPlaylistId(
  context: PlayContext | null,
  playlists: readonly { id: string }[],
): string | null {
  if (!context?.path?.startsWith(PLAYLIST_PATH)) return null;
  const id = context.path.slice(PLAYLIST_PATH.length);
  return playlists.some((p) => p.id === id) ? id : null;
}
