export type MixKind = 'daily' | 'weekly';

export const MIX_KINDS: readonly MixKind[] = ['daily', 'weekly'];

export interface Mix {
  kind: MixKind;
  /** dayKey or weekKey. */
  key: string;
  builtAt: number;
  /** Playing order, own and `sg-` ids. */
  ids: string[];
  /** The `sg-` ones. */
  newIds: string[];
  /** Failed download attempts per song. */
  fails?: Record<string, number>;
}

/** The mix being downloaded ahead, not shown until it is complete. */
export interface NextMix extends Mix {
  fails: Record<string, number>;
}

/**
 * Song → time of its first download failure that could not be blamed on it. Saved with the mixes,
 * so that closing the app does not start the count again.
 */
export type Doubts = Record<string, number>;

/** 'small': fewer than MIN_LIBRARY songs, so there is no card. */
export type MixStatus =
  | 'idle'
  | 'building'
  | 'downloading'
  | 'needsNetwork'
  | 'needsWifi'
  | 'noSpace'
  | 'failed'
  | 'small';
