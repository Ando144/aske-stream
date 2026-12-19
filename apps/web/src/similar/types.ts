import type { LocalTrack } from '../storage/types';

export const SUGGESTION_PREFIX = 'sg-';
export const isSuggestionId = (id: string | null | undefined): boolean =>
  !!id?.startsWith(SUGGESTION_PREFIX);
export const suggestionIdFor = (videoId: string) => `${SUGGESTION_PREFIX}${videoId}`;

export interface SuggestionInfo {
  videoId: string;
  thumbnail: string;
  /** Epoch ms. */
  addedAt: number;
  /** First time it started playing. */
  playedAt: number | null;
  /** The user pressed "Save". */
  keptAt: number | null;
  /** Download failed: the player will skip it. */
  failed?: boolean;
}

/**
 * A YouTube suggestion: LocalTrack shape (source 'youtube', sourceRef videoId, hasCover false,
 * likedAt null, locations {} until downloaded, then { device: true }).
 */
export interface EphemeralTrack extends LocalTrack {
  suggestion: SuggestionInfo;
}

export interface PlayMark {
  trackId: string;
  startedAt: number;
}
