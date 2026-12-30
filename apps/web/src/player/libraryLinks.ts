import type { usePlayer } from '../stores/player';
import { useLibrary } from '../stores/library';
import { hiddenTrackIds, mainLibraryIds } from '../lib/mainLibrary';
import { savedCopyOf } from '../lib/savedCopy';
import { findTrack } from '../lib/trackLookup';
import { suggestionIdFor } from '../similar/types';
import { setProtectedProvider } from '../stores/offline';
import { insertShuffled } from './shuffleCycle';

export interface LibraryLinkDeps {
  store: Pick<typeof usePlayer, 'getState' | 'setState'>;
  forgetTracks: (removed: Set<string>) => void;
  persist: () => void;
}

type Tracks = ReturnType<typeof useLibrary.getState>['tracks'];

/** `sg-` ids left with nothing to play: saved copy deleted and temporary one gone. */
function orphanedSuggestions(removed: Set<string>, before: Tracks): string[] {
  return [...removed].flatMap((id) => {
    const track = before[id];
    if (track?.source !== 'youtube' || !track.sourceRef) return [];
    const suggestionId = suggestionIdFor(track.sourceRef);
    return findTrack(suggestionId) ? [] : [suggestionId];
  });
}

/** Deleting the playing song (or any queued one) must not leave the player on a ghost. */
function watchRemovals({ store, forgetTracks }: LibraryLinkDeps): void {
  useLibrary.subscribe((state, prev) => {
    if (state.tracks === prev.tracks) return;
    const removed = new Set(Object.keys(prev.tracks).filter((id) => !(id in state.tracks)));
    if (!removed.size) return;
    for (const id of orphanedSuggestions(removed, prev.tracks)) removed.add(id);
    const p = store.getState();
    const used = [p.currentId, ...p.context, ...p.queue].some(
      (id) => id !== null && removed.has(id),
    );
    if (used) forgetTracks(removed);
  });
}

type LibraryState = ReturnType<typeof useLibrary.getState>;

function addNewSongs(
  { store, persist }: LibraryLinkDeps,
  state: LibraryState,
  prev: LibraryState,
): void {
  const p = store.getState();
  if (p.contextInfo?.live !== 'library' || !p.context.length) return;
  const known = new Set(p.original);
  // The library arriving at startup is not an addition: the restored list stays as it was left.
  if (!prev.order.length && state.order.some((id) => known.has(id))) return;
  // Only songs that are new to the library, or the ones taken out of "up next" would come back.
  const before = new Set(prev.order);
  const inPlayer = new Set([...p.original, ...p.context, ...p.queue, p.currentId]);
  // The copy just saved from a suggestion that is already there is the same song.
  const playsAsSuggestion = (id: string) => {
    const track = state.tracks[id];
    return track?.source === 'youtube' && inPlayer.has(suggestionIdFor(track.sourceRef ?? ''));
  };
  const fresh = state.order.filter(
    (id) => !known.has(id) && !before.has(id) && !playsAsSuggestion(id),
  );
  const added = mainLibraryIds(fresh, state.tracks, state.playlists ?? []);
  if (!added.length) return;
  store.setState({
    original: [...p.original, ...added],
    context: p.contextShuffled
      ? insertShuffled(p.context, p.index, added)
      : [...p.context, ...added],
  });
  persist();
}

/** Only songs after `index` leave, so `index` keeps pointing at the same position. */
function dropUpcomingHidden({ store, persist }: LibraryLinkDeps, state: LibraryState): void {
  const p = store.getState();
  if (p.contextInfo?.live !== 'library' || !p.context.length) return;
  const hidden = hiddenTrackIds(state.playlists ?? [], (id) => state.tracks[id]?.likedAt != null);
  for (const id of [...p.context.slice(0, p.index + 1), p.currentId]) {
    if (id !== null) hidden.delete(id);
  }
  const original = p.original.filter((id) => !hidden.has(id));
  const context = p.context.filter((id) => !hidden.has(id));
  if (original.length === p.original.length && context.length === p.context.length) return;
  store.setState({ original, context });
  persist();
}

/**
 * A live library list (shuffle or not) picks up songs added while it plays, and drops the upcoming
 * ones that become hidden: a download enters the library seconds before its hidden playlist.
 */
function watchAdditions(deps: LibraryLinkDeps): void {
  useLibrary.subscribe((state, prev) => {
    if (state.order !== prev.order) addNewSongs(deps, state, prev);
    if (state.playlists !== prev.playlists) dropUpcomingHidden(deps, state);
  });
}

/** Never rotate out the song that is playing or the one coming next. */
function protectPlayingSongs({ store }: LibraryLinkDeps): void {
  setProtectedProvider(() => {
    const s = store.getState();
    const ids = new Set<string>();
    if (s.mode === 'track') {
      const nextId = s.queue[0] ?? s.context[s.index + 1];
      const { tracks } = useLibrary.getState();
      for (const id of [s.currentId, nextId]) {
        if (!id) continue;
        ids.add(id);
        const copy = savedCopyOf(id, tracks);
        if (copy) ids.add(copy.id);
      }
    }
    return ids;
  });
}

export function linkPlayerToLibrary(deps: LibraryLinkDeps): void {
  watchRemovals(deps);
  watchAdditions(deps);
  protectPlayingSongs(deps);
}
