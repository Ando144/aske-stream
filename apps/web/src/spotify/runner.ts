import {
  buildLibraryIndex,
  findLibraryMatch,
  type LibraryIndex,
} from '@aske/shared/spotify/library';
import { judgeResults, searchQueryFor } from '@aske/shared/spotify/match';
import { SPOTIFY_LIMITS, type SourceTrack, type TrackOutcome } from '@aske/shared/spotify/types';
import type { SearchResult } from '@aske/shared/youtube';
import { searchOnPhone } from '../native/downloader';
import { useLibrary } from '../stores/library';

export interface RunnerDeps {
  search(query: string): Promise<SearchResult[]>;
  library: LibraryIndex;
}

const SEARCH_ATTEMPTS = 2;

/** `null` when the run was aborted before the track got an answer. */
async function matchTrack(
  track: SourceTrack,
  deps: RunnerDeps,
  signal: AbortSignal | undefined,
): Promise<TrackOutcome | null> {
  const trackId = findLibraryMatch(deps.library, track);
  if (trackId !== null) return { kind: 'library', trackId };
  for (let attempt = 1; attempt <= SEARCH_ATTEMPTS; attempt++) {
    if (signal?.aborted) return null;
    try {
      const results = await deps.search(searchQueryFor(track));
      return signal?.aborted ? null : judgeResults(track, results);
    } catch (err) {
      console.warn(err);
    }
  }
  return signal?.aborted ? null : { kind: 'missing', failed: true };
}

export async function runMatching(
  tracks: readonly SourceTrack[],
  done: readonly (TrackOutcome | null)[],
  deps: RunnerDeps,
  opts: {
    concurrency?: number;
    signal?: AbortSignal;
    onOutcome(index: number, o: TrackOutcome): void;
  },
): Promise<void> {
  const pending = tracks.flatMap((track, index) => (done[index] ? [] : [{ track, index }]));
  let next = 0;
  const worker = async () => {
    while (!opts.signal?.aborted) {
      const item = pending[next++];
      if (!item) return;
      const outcome = await matchTrack(item.track, deps, opts.signal);
      if (outcome) opts.onOutcome(item.index, outcome);
    }
  };
  const size = Math.max(1, opts.concurrency ?? SPOTIFY_LIMITS.searchConcurrency);
  await Promise.all(Array.from({ length: size }, worker));
}

export function phoneSearch(lang: string): (query: string) => Promise<SearchResult[]> {
  return async (query) => {
    const page = await searchOnPhone(query, 'songs', lang);
    return page.results.filter((result) => result.kind === 'video');
  };
}

export function libraryIndexNow(): LibraryIndex {
  const tracks = Object.values(useLibrary.getState().tracks);
  return buildLibraryIndex(tracks.filter((track) => track.kind === 'music'));
}
