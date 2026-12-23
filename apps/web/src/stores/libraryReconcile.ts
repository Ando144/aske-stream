import type { LibraryState } from './libraryState';

export type LibraryData = Pick<LibraryState, 'tracks' | 'order' | 'playlists' | 'folders'>;

/** Same plain data (what JSON can hold). A field that is `undefined` counts as missing. */
export function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  for (const key in left) if (!sameData(left[key], right[key])) return false;
  for (const key in right) if (right[key] !== undefined && left[key] === undefined) return false;
  return true;
}

function keepList<T extends { id: string }>(now: T[], next: T[]): T[] {
  const byId = new Map(now.map((item) => [item.id, item]));
  const merged = next.map((item) => {
    const old = byId.get(item.id);
    return old && sameData(old, item) ? old : item;
  });
  const same = merged.length === now.length && merged.every((item, i) => item === now[i]);
  return same ? now : merged;
}

/**
 * `next`, but reusing from `now` every object that did not change, so that the screen only draws
 * again what is different (nothing at all, most of the times the library is read again).
 */
export function reconcileLibrary(now: LibraryData, next: LibraryData): LibraryData {
  let same = Object.keys(now.tracks).length === Object.keys(next.tracks).length;
  const tracks: LibraryData['tracks'] = {};
  for (const [id, track] of Object.entries(next.tracks)) {
    const old = now.tracks[id];
    const kept = old && sameData(old, track) ? old : track;
    if (kept !== old) same = false;
    tracks[id] = kept;
  }
  return {
    tracks: same ? now.tracks : tracks,
    order: sameData(now.order, next.order) ? now.order : next.order,
    playlists: keepList(now.playlists, next.playlists),
    folders: keepList(now.folders, next.folders),
  };
}
