import { LIMITS } from '../index';
import type { SearchResult } from '../youtube';

export interface SourceTrack {
  title: string;
  artists: string[];
  durationMs: number; // 0 = unknown
  spotifyId?: string; // 22 alphanumeric chars
}
export interface SourcePlaylist {
  name: string;
  sourceUrl?: string; // only https://open.spotify.com/playlist/{id}
  tracks: SourceTrack[];
}
/** A playlist as it travels in a parcel. Older apps and Hubs do not know `skippedKeys`. */
export interface ParcelPlaylist extends SourcePlaylist {
  /** sourceTrackKey() of the songs the sender unchecked, so they are not offered again. */
  skippedKeys?: string[];
}
export const SPOTIFY_LIMITS = {
  playlistMaxTracks: LIMITS.playlistMaxTracks, // 1000
  embedMaxTracks: 100, // the embed page never lists more
  artistsMax: 10,
  parcelMaxPlaylists: 20,
  parcelMaxTracks: 5000,
  skippedKeyMaxLength: 1000, // a full title and artist, with room for Unicode decomposition
  searchConcurrency: 3,
} as const;

export interface Candidate {
  videoId: string;
  title: string;
  author: string;
  durationSec?: number;
  thumbnail: string;
  score: number; // 0..1
}
export type MatchVerdict =
  | { kind: 'sure'; pick: Candidate }
  | { kind: 'doubtful'; candidates: Candidate[] } // 1..3, best first
  | { kind: 'missing' };
export type TrackOutcome =
  | { kind: 'library'; trackId: string }
  | { kind: 'sure'; pick: Candidate }
  // choice: undefined = not answered yet, null = "skip it", string = chosen videoId
  | { kind: 'doubtful'; candidates: Candidate[]; choice?: string | null }
  | { kind: 'missing'; failed?: boolean }; // failed = the search itself failed
export type { SearchResult };
