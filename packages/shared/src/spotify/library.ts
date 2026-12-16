import { cleanArtist, cleanTitle } from '../youtube';
import { normalizeText } from './text';
import type { SourceTrack } from './types';

export interface LibraryTrackLite {
  id: string;
  title: string;
  artist: string;
  durationMs: number;
  kind?: 'music' | 'podcast';
}

export interface LibraryIndex {
  readonly size: number;
}

interface IndexedTrack {
  id: string;
  artist: string;
  durationMs: number;
}

interface TitleIndex extends LibraryIndex {
  readonly byTitle: ReadonlyMap<string, readonly IndexedTrack[]>;
}

const MAX_DURATION_DIFF_MS = 5_000;

function titleKey(title: string): string {
  return normalizeText(cleanTitle(title));
}

function artistKey(artist: string): string {
  return normalizeText(cleanArtist(artist));
}

export function buildLibraryIndex(tracks: readonly LibraryTrackLite[]): LibraryIndex {
  const byTitle = new Map<string, IndexedTrack[]>();
  let size = 0;
  for (const track of tracks) {
    const key = titleKey(track.title);
    if (track.kind === 'podcast' || !key) continue;
    const entry = { id: track.id, artist: artistKey(track.artist), durationMs: track.durationMs };
    const list = byTitle.get(key);
    if (list) list.push(entry);
    else byTitle.set(key, [entry]);
    size += 1;
  }
  const index: TitleIndex = { size, byTitle };
  return index;
}

// Whole words only, so that "Queen" does not match "Queensryche".
function containsWords(text: string, words: string): boolean {
  return ` ${text} `.includes(` ${words} `);
}

function sameArtist(libraryArtist: string, sourceArtists: readonly string[]): boolean {
  if (!libraryArtist) return false;
  return sourceArtists.some(
    (artist) =>
      artist !== '' &&
      (containsWords(libraryArtist, artist) || containsWords(artist, libraryArtist)),
  );
}

// An unknown duration is accepted, but loses against any known one within the margin.
function durationDistance(a: number, b: number): number {
  return a === 0 || b === 0 ? MAX_DURATION_DIFF_MS + 1 : Math.abs(a - b);
}

export function findLibraryMatch(index: LibraryIndex, t: SourceTrack): string | null {
  const candidates = (index as TitleIndex).byTitle.get(titleKey(t.title)) ?? [];
  const artists = t.artists.map(artistKey);
  let best: { id: string; distance: number } | null = null;
  for (const candidate of candidates) {
    if (!sameArtist(candidate.artist, artists)) continue;
    const unknown = candidate.durationMs === 0 || t.durationMs === 0;
    const distance = durationDistance(candidate.durationMs, t.durationMs);
    if (!unknown && distance > MAX_DURATION_DIFF_MS) continue;
    if (!best || distance < best.distance) best = { id: candidate.id, distance };
  }
  return best?.id ?? null;
}
