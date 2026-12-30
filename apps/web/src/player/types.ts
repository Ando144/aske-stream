import type { RepeatMode } from './queue';
import type { ShuffleCycles } from './shuffleCycle';

export interface RadioItem {
  key: string;
  name: string;
  streamUrl: string;
  favicon: string;
  hls: boolean;
  rbUuid: string | null;
  subtitle: string;
}

export interface PlayContext {
  label: string;
  path?: string;
  /** The list follows the whole library: songs added later join the upcoming ones. */
  live?: 'library';
  /** Memory key of the shuffle cycle; defaults to `path` or `label`. */
  cycleKey?: string;
  /** The list is never shuffled (podcasts). */
  fixedOrder?: boolean;
}

export interface PlayerState {
  mode: 'idle' | 'track' | 'radio';
  currentId: string | null;
  fromQueue: boolean;
  queue: string[];
  context: string[];
  /** Context order before shuffling, restored when shuffle is turned off. */
  original: string[];
  index: number;
  contextInfo: PlayContext | null;
  /** Songs already heard in shuffle, per list. */
  shuffleCycles: ShuffleCycles;
  /** Global preference shown by the shuffle switch. */
  shuffle: boolean;
  /** Whether the list that is playing is shuffled (podcasts and study mode leave `shuffle` alone). */
  contextShuffled: boolean;
  repeat: RepeatMode;
  /** Ids in "Next from…" added by the "similar songs" button; they show a spark. */
  suggested: string[];
  /** Suggestion being downloaded so it can play (not saved). */
  preparingId: string | null;
  /** The list keeps adding similar songs by itself. */
  similarOn: boolean;
  isPlaying: boolean;
  buffering: boolean;
  position: number;
  duration: number;
  volume: number;
  muted: boolean;
  rate: number;
  station: RadioItem | null;
  stationList: RadioItem[];

  playTracks: (
    ids: string[],
    startId?: string | null,
    opts?: {
      shuffle?: boolean;
      context?: PlayContext;
      /** The loaded song goes on; `ids` come after it and after the queue. */
      keepCurrent?: boolean;
    },
  ) => void;
  playAt: (contextIndex: number) => void;
  playFromQueue: (queueIndex: number) => void;
  togglePlay: () => void;
  /** Makes it sound; does nothing if it already does. */
  resume: () => void;
  pause: () => void;
  next: () => void;
  /** The bare overload lets it be wired straight to a button's onClick. */
  previous: {
    (): void;
    (opts?: { skipRestart?: boolean }): void;
  };
  seek: (seconds: number) => void;
  seekBy: (delta: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setRate: (rate: number) => void;
  toggleShuffle: () => void;
  /** New order for every shuffle round; what was already heard stays at the end. */
  reshuffle: () => void;
  cycleRepeat: () => void;
  playNext: (ids: string[]) => void;
  addToQueue: (ids: string[]) => void;
  removeFromQueue: (queueIndex: number) => void;
  clearQueue: () => void;
  moveInQueue: (from: number, to: number) => void;
  /** Indices relative to the "Next from…" list (context after the current song). */
  moveUpcoming: (from: number, to: number) => void;
  removeUpcoming: (upcomingIndex: number) => void;
  /** Replaces what comes after the current song in the list; `suggested` marks the added ones. */
  setUpcoming: (upcoming: string[], suggested: string[]) => void;
  /** Turns similar songs off and removes the suggestions not played yet. */
  stopSimilar: () => void;
  playStation: (station: RadioItem, list?: RadioItem[]) => void;
}

/** What `persist()` stores under `player-v2`. */
export interface SavedPlayer {
  currentId: string | null;
  fromQueue: boolean;
  queue: string[];
  context: string[];
  original: string[];
  index: number;
  /** Means `contextShuffled`; the name is kept for compatibility with saved data. */
  shuffle: boolean;
  repeat: RepeatMode;
  position: number;
  contextInfo: PlayContext | null;
  shuffleCycles?: ShuffleCycles;
  suggested?: string[];
  similarOn?: boolean;
}
