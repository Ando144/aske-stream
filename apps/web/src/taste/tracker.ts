import { findTrack } from '../lib/trackLookup';
import { isSuggestionId } from '../similar/types';
import {
  advanceSession,
  isRestart,
  startSession,
  type ListenSession,
  type PlayerSample,
} from '../stats/listen';
import { usePlayer } from '../stores/player';
import { getTasteRepo, isLearning, onTasteCleared, useTaste } from '../stores/taste';
import type { TasteRepo } from './repo';

export interface TasteSong {
  title: string;
  artist: string;
  /** 0 when unknown. */
  durationSec: number;
}

export interface TasteTrackerDeps {
  repo: TasteRepo;
  isEnabled(): boolean;
  /** null for podcasts or unknown songs. */
  lookup(id: string): TasteSong | null;
  newId(): string;
}

export interface TasteTracker {
  onSample(sample: PlayerSample): void;
  /** The app is closing: only a finished listen is saved, since closing is never a skip. */
  flush(): void;
  /** Forgets what was heard so far: the song playing counts again from this point only. */
  forget(): void;
}

const MIN_HEARD_SEC = 3;
const SKIP_RATIO = 0.2;
const FINISHED_RATIO = 0.8;
/** Closing this near the end means the person got there: seeking forward is not a skip. */
const NEAR_END_SEC = 15;
const KEEP_DAYS = 180;
const DAY_MS = 86_400_000;

interface OpenListen {
  id: string;
  song: TasteSong;
  listen: ListenSession;
  /**
   * Where listening really began, null until something is heard. A resumed song can show
   * position 0 while it loads, so the first sample does not tell.
   */
  startedFrom: number | null;
  heardAt: number;
  /** Only the last part is known: what came before was forgotten. */
  partial?: boolean;
}

function ratioOf({ listen }: OpenListen): number | null {
  if (listen.listenedSec < MIN_HEARD_SEC || !(listen.durationSec > 0)) return null;
  return Math.min(1, listen.listenedSec / listen.durationSec);
}

/** A low ratio that is not a rejection: resumed late, or sought forward to the end. */
function falseSkip({ listen, startedFrom, partial }: OpenListen): boolean {
  return (
    (partial === true && listen.lastPosition > listen.durationSec * SKIP_RATIO) ||
    (startedFrom ?? 0) > listen.durationSec * SKIP_RATIO ||
    listen.durationSec - listen.lastPosition < NEAR_END_SEC
  );
}

function save(repo: TasteRepo, open: OpenListen, ratio: number): void {
  const trackId = open.listen.trackId;
  repo
    .put({
      id: open.id,
      kind: 'listen',
      trackId,
      title: open.song.title,
      artist: open.song.artist,
      suggested: isSuggestionId(trackId),
      at: open.heardAt,
      ratio,
    })
    .catch((err: unknown) => {
      console.warn('Could not save what was heard', err);
    });
}

function advance(open: OpenListen, sample: PlayerSample): void {
  const before = open.listen;
  open.listen = advanceSession(before, sample).session;
  if (open.listen.listenedSec > before.listenedSec) {
    open.startedFrom ??= before.lastPosition;
    open.heardAt = sample.now;
  }
}

export function createTasteTracker(deps: TasteTrackerDeps): TasteTracker {
  let open: OpenListen | null = null;

  function close(): void {
    const s = open;
    open = null;
    if (!s) return;
    const ratio = ratioOf(s);
    if (ratio === null || (ratio < SKIP_RATIO && falseSkip(s))) return;
    save(deps.repo, s, ratio);
  }

  function begin(sample: PlayerSample & { trackId: string }): void {
    const song = deps.lookup(sample.trackId);
    if (!song) return;
    // The player may still report the previous song's duration; advancing corrects it.
    const listen = startSession({ ...sample, durationSec: song.durationSec });
    open = { id: deps.newId(), song, listen, startedFrom: null, heardAt: sample.now };
  }

  return {
    onSample(sample) {
      if (!deps.isEnabled()) {
        open = null;
        return;
      }
      if (open && (open.listen.trackId !== sample.trackId || isRestart(open.listen, sample))) {
        close();
      }
      if (open) advance(open, sample);
      else if (sample.trackId) begin({ ...sample, trackId: sample.trackId });
    },
    flush() {
      if (!open || !deps.isEnabled()) return;
      const ratio = ratioOf(open);
      // Same id: the normal close overwrites it if the app survives.
      if (ratio !== null && ratio >= FINISHED_RATIO) save(deps.repo, open, ratio);
    },
    forget() {
      if (!open) return;
      const listen = { ...open.listen, listenedSec: 0 };
      open = { ...open, id: deps.newId(), listen, startedFrom: null, partial: true };
    },
  };
}

function currentSample(): PlayerSample {
  const p = usePlayer.getState();
  return {
    trackId: p.mode === 'track' ? p.currentId : null,
    isPlaying: p.isPlaying,
    position: p.position,
    durationSec: p.duration,
    now: Date.now(),
  };
}

function lookup(id: string): TasteSong | null {
  const track = findTrack(id);
  if (!track || track.kind === 'podcast') return null;
  const durationSec = track.durationMs > 0 ? track.durationMs / 1000 : 0;
  return { title: track.title, artist: track.artist, durationSec };
}

/** At start: drops old records, or everything if a delete failed after a "no". */
function tidyUp(repo: TasteRepo): void {
  if (isLearning()) {
    repo.purgeBefore(Date.now() - KEEP_DAYS * DAY_MS).catch((err: unknown) => {
      console.warn('Could not delete old taste records', err);
    });
  } else if (useTaste.getState().consent === 'off') {
    repo.clear().catch((err: unknown) => {
      console.warn('Could not delete what was learnt', err);
    });
  }
}

/** Wires the tracker to usePlayer, useTaste and pagehide. Returns an unsubscribe. */
export function startTasteTracker(): () => void {
  const repo = getTasteRepo();
  const tracker = createTasteTracker({
    repo,
    isEnabled: isLearning,
    lookup,
    newId: () => crypto.randomUUID(),
  });
  tidyUp(repo);
  const feed = () => tracker.onSample(currentSample());
  const onPageHide = () => tracker.flush();
  const stopPlayer = usePlayer.subscribe(feed);
  // Turning the permission off drops the open listen right away.
  const stopConsent = useTaste.subscribe(feed);
  const stopClear = onTasteCleared(() => tracker.forget());
  window.addEventListener('pagehide', onPageHide);
  return () => {
    stopPlayer();
    stopConsent();
    stopClear();
    window.removeEventListener('pagehide', onPageHide);
  };
}
