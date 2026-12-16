import { findSpotifyPlaylistId, spotifyPlaylistUrl } from '@aske/shared/spotify/link';
import { sourceTrackKey } from '@aske/shared/spotify/text';
import type { SourcePlaylist, SourceTrack, TrackOutcome } from '@aske/shared/spotify/types';
import { kvGet, kvSet } from '../offline/db';

/** Where an imported playlist came from, so this phone can bring only its new songs later. */
export interface PlaylistOrigin {
  playlistId: string;
  sourceUrl: string | null;
  sourceName: string;
  handledKeys: string[];
  updatedAt: number;
}

const KEY = 'spotify-origins-v1';

type Origins = Record<string, PlaylistOrigin>;

export async function loadOrigins(): Promise<Origins> {
  return (await kvGet<Origins>(KEY)) ?? {};
}

let writes: Promise<void> = Promise.resolve();

/** Writes are read-modify-write over one key: running them in turn avoids losing any. */
function update(change: (all: Origins) => Origins): Promise<void> {
  const run = writes.then(async () => kvSet(KEY, change(await loadOrigins())));
  // The caller receives the failure through `run`; the chain must survive it.
  writes = run.catch(() => undefined);
  return run;
}

export function saveOrigin(o: PlaylistOrigin): Promise<void> {
  return update((all) => {
    const stored = all[o.playlistId]?.handledKeys ?? [];
    const handledKeys = [...new Set([...stored, ...o.handledKeys])];
    return { ...all, [o.playlistId]: { ...o, handledKeys } };
  });
}

export function forgetOrigin(playlistId: string): Promise<void> {
  return update((all) =>
    Object.fromEntries(Object.entries(all).filter(([id]) => id !== playlistId)),
  );
}

export function onlyNewTracks(source: SourcePlaylist, origin: PlaylistOrigin): SourcePlaylist {
  const handled = new Set(origin.handledKeys);
  return { ...source, tracks: source.tracks.filter((t) => !handled.has(sourceTrackKey(t))) };
}

/** Missing and unanswered songs are not handled: the next refresh searches them again. */
function isHandled(outcome: TrackOutcome | null | undefined): boolean {
  if (!outcome || outcome.kind === 'missing') return false;
  return outcome.kind !== 'doubtful' || outcome.choice !== undefined;
}

export function handledKeysOf(
  tracks: readonly SourceTrack[],
  outcomes: readonly (TrackOutcome | null)[],
): string[] {
  const keys = tracks.filter((_, i) => isHandled(outcomes[i])).map(sourceTrackKey);
  return [...new Set(keys)];
}

function normalizedUrl(url: string | null | undefined): string | null {
  const id = url ? findSpotifyPlaylistId(url) : null;
  return id && spotifyPlaylistUrl(id);
}

/** Most recent origin of this Spotify playlist whose library playlist still exists. */
export function findImportedOrigin(
  origins: Record<string, PlaylistOrigin>,
  sourceUrl: string | undefined,
  existingPlaylistIds: ReadonlySet<string>,
): PlaylistOrigin | null {
  const url = normalizedUrl(sourceUrl);
  if (!url) return null;
  const matches = Object.values(origins)
    .filter((o) => existingPlaylistIds.has(o.playlistId) && normalizedUrl(o.sourceUrl) === url)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return matches[0] ?? null;
}
