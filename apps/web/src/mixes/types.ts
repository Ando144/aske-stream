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
  /** Daily built without its new songs. */
  pendingNew: boolean;
}

/** 'small': fewer than MIN_LIBRARY songs, so there is no card. */
export type MixStatus = 'idle' | 'building' | 'needsNetwork' | 'failed' | 'small';
