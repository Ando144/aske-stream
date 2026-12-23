export interface SongRef {
  title: string;
  artist: string;
}

/** -1 (skipped a lot) … 0 (unknown) … 1 (loved). */
export type Affinity = (song: SongRef) => number;

export interface TasteEvent {
  id: string;
  kind: 'listen' | 'keep';
  trackId: string;
  title: string;
  artist: string;
  /** True for temporary suggestions (`sg-…`). */
  suggested: boolean;
  at: number; // epoch ms
  /** Share of the song really listened to, 0…1. Always 1 for 'keep'. */
  ratio: number;
}
