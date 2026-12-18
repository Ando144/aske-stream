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

const normalizeName = (name: string) => name.trim().toLowerCase();

function mergeSongs(a: readonly PendingSong[], b: readonly PendingSong[]): PendingSong[] {
  const seen = new Set<string>();
  return [...a, ...b].filter((s) => !seen.has(s.videoId) && !!seen.add(s.videoId));
}

function mergePlaylists(
  prev: readonly PendingPlaylist[],
  next: readonly PendingPlaylist[],
): PendingPlaylist[] {
  const byName = new Map<string, PendingPlaylist>();
  for (const list of [...prev, ...next]) {
    const key = normalizeName(list.name);
    const known = byName.get(key);
    byName.set(key, known ? { ...known, items: mergeSongs(known.items, list.items) } : list);
  }
  return [...byName.values()];
}

/** Joins a new pending list with one that was still waiting, so nothing is lost. */
export function mergePending(prev: PendingRestore | null, next: PendingRestore): PendingRestore {
  if (!prev) return next;
  const playlists = mergePlaylists(prev.playlists, next.playlists);
  const inPlaylist = new Set(playlists.flatMap((p) => p.items.map((i) => i.videoId)));
  return {
    createdAt: next.createdAt,
    mode: next.mode,
    playlists,
    loose: mergeSongs(prev.loose, next.loose).filter((s) => !inPlaylist.has(s.videoId)),
    likes: [...new Set([...prev.likes, ...next.likes])],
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
