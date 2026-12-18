import type { PendingPlaylist, PendingSong, RestorePlan } from './types';

export interface PendingRestore {
  createdAt: number;
  mode: 'later' | 'wifi';
  playlists: PendingPlaylist[];
  /** Missing songs that are in no playlist. */
  loose: PendingSong[];
  /** videoIds to like once they reach the library. */
  likes: string[];
}

export function pendingFromPlan(
  plan: RestorePlan,
  mode: 'later' | 'wifi',
  now = Date.now(),
): PendingRestore {
  const inPlaylist = new Set(plan.pendingPlaylists.flatMap((p) => p.items.map((i) => i.videoId)));
  return {
    createdAt: now,
    mode,
    playlists: plan.pendingPlaylists,
    loose: plan.pending.filter((s) => !inPlaylist.has(s.videoId)),
    likes: plan.pending.filter((s) => s.liked).map((s) => s.videoId),
  };
}

/** Splits likes into those whose song is already in the library and those still to wait for. */
export function remainingLikes(
  likes: readonly string[],
  has: (videoId: string) => boolean,
): { apply: string[]; keep: string[] } {
  const apply: string[] = [];
  const keep: string[] = [];
  for (const id of likes) (has(id) ? apply : keep).push(id);
  return { apply, keep };
}

export function shouldAutoStart(pending: PendingRestore | null, onWifi: boolean | undefined) {
  return pending !== null && pending.mode === 'wifi' && onWifi === true;
}
