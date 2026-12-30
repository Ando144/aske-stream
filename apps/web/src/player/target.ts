import { findTrack } from '../lib/trackLookup';
import { resolveAudio } from '../storage/media';
import { canUseNetwork } from '../stores/connectivity';
import { useOffline } from '../stores/offline';
import { nextPlayable, type Cursor, type CursorMove } from './playable';
import { suggestionStatus } from './suggestionGate';

/** The cache is keyed by the id of the song found: a saved suggestion has another one. */
export function availableOffline(id: string): boolean {
  const track = findTrack(id);
  return !!track?.locations.device || !!useOffline.getState().entries[track?.id ?? id];
}

/** A suggestion that is still downloading can play once it is ready, if there is a network. */
export function canPlayNow(id: string): boolean {
  if (availableOffline(id)) return true;
  const status = suggestionStatus(id);
  if (status === 'failed') return false;
  if (status === 'pending') return canUseNetwork();
  const locations = findTrack(id)?.locations;
  return canUseNetwork() && !!(locations?.cloudflare || locations?.drive);
}

/** Device file → offline cache → cloud stream (see storage/media.ts). */
export async function sourceFor(trackId: string): Promise<string | null> {
  const track = findTrack(trackId);
  if (!track) return null;
  return resolveAudio(track, !!useOffline.getState().entries[track.id]);
}

export type Target = { move: CursorMove; src: string } | { move: CursorMove; waitFor: string };

const isPending = (id: string) => suggestionStatus(id) === 'pending' && canUseNetwork();

/** A target for `id` at `move`: wait for it, play its source, or null if it has neither. */
async function targetFor(move: CursorMove, id: string): Promise<Target | null> {
  if (isPending(id)) return { move, waitFor: id };
  const src = await sourceFor(id);
  return src ? { move, src } : null;
}

/** The cursor's song if it has a source; otherwise the next one that has. Changes nothing. */
export async function findTarget(cursor: Cursor, skipCurrent: boolean): Promise<Target | null> {
  const failed = new Set<string>();
  const id = cursor.currentId;
  if (id && !skipCurrent) {
    const target = await targetFor(cursor, id);
    if (target) return target;
  }
  if (id) failed.add(id);
  const canPlay = (candidate: string) => !failed.has(candidate) && canPlayNow(candidate);
  for (;;) {
    const move = nextPlayable(cursor, canPlay, { includeCurrent: !skipCurrent });
    if (!move?.currentId) return null;
    const target = await targetFor(move, move.currentId);
    if (target) return target;
    failed.add(move.currentId);
  }
}
