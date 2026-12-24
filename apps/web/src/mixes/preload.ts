import type { WaitOutcome } from '../similar/wait';
import type { Doubts } from './types';

const RETRY_SONG_MS = 10 * 60_000;
/** This many failures in a row are blamed on YouTube or the network, not on the songs. */
const BROKEN_STREAK = 3;
const BROKEN_WAIT_MS = 30 * 60_000;
/** How long a failure with nothing arriving stays in doubt: YouTube may be down that long. */
const DOUBT_MS = 60 * 60_000;

export type PreloadBlock = 'off' | 'offline' | 'wifi' | 'space' | 'power';
type PreloadResult = PreloadBlock | 'broken' | 'done';

export interface PreloadDeps {
  /** Songs of the mixes still without audio, most urgent first. Read again before each one. */
  pending(): readonly string[];
  /** Checked before each song. */
  blocked(): Promise<PreloadBlock | null>;
  download(id: string): Promise<WaitOutcome>;
  /** After each one: progress and promotion. */
  onSettled(id: string, ok: boolean): void;
  /** Failures that count. */
  onFailed(ids: readonly string[]): void;
  /** Saved by the caller, so they outlive the app being closed. */
  doubts(): Readonly<Doubts>;
  setDoubts(doubts: Doubts): void;
  now(): number;
}

/** Downloads ahead one song at a time. Calling it while it runs joins that run. */
export function createPreloader(deps: PreloadDeps): () => Promise<PreloadResult> {
  const triedAt = new Map<string, number>();
  let brokenUntil = -Infinity;
  let running: Promise<PreloadResult> | null = null;

  const due = (id: string) => deps.now() - (triedAt.get(id) ?? -Infinity) >= RETRY_SONG_MS;
  // Untried songs first, then the ones tried (or doubted, before a restart) longest ago: bad ones
  // must not stay in front.
  const lastTry = (id: string) => triedAt.get(id) ?? deps.doubts()[id] ?? Number.MIN_SAFE_INTEGER;
  const nextId = () =>
    deps
      .pending()
      .filter(due)
      .sort((a, b) => lastTry(a) - lastTry(b))[0];

  /** Downloads until it has to stop; `failed` collects the failures not yet reported. */
  async function loop(failed: string[], arrived: () => void): Promise<PreloadResult> {
    for (;;) {
      if (!nextId()) return 'done';
      const block = await deps.blocked();
      if (block) return block;
      // Read after the slow check, so it is fresh when the download starts.
      const id = nextId();
      if (!id) return 'done';
      triedAt.set(id, deps.now());
      const outcome = await deps.download(id);
      deps.onSettled(id, outcome === 'ready');
      if (outcome === 'ready') {
        arrived();
        report(failed.splice(0));
      }
      if (outcome === 'ready') continue;
      const cut = await deps.blocked();
      // Stopped, or failed because downloads are no longer allowed: it says nothing about the song.
      if (cut === 'off' || cut === 'offline' || cut === 'wifi') {
        triedAt.delete(id);
        return cut;
      }
      if (outcome === 'cancelled') continue;
      failed.push(id);
      if (failed.length >= BROKEN_STREAK) {
        brokenUntil = deps.now() + BROKEN_WAIT_MS;
        return 'broken';
      }
      // A download that never ends would hold up every other one.
      if (outcome === 'timeout') return 'done';
    }
  }

  function report(ids: readonly string[]) {
    if (ids.length) deps.onFailed(ids);
  }

  /** YouTube may be down: a failure counts only if the song was already failing long ago. */
  function reportDoubtful(ids: readonly string[]) {
    if (!ids.length) return;
    const now = deps.now();
    const doubts = { ...deps.doubts() };
    const counted: string[] = [];
    for (const id of ids) {
      const since = doubts[id];
      // A time ahead of the clock (it was changed) would never be old enough.
      if (since === undefined || since > now) doubts[id] = now;
      else if (now - since >= DOUBT_MS) counted.push(id);
    }
    deps.setDoubts(doubts);
    report(counted);
  }

  function clearDoubts() {
    const doubts = Object.entries(deps.doubts());
    if (!doubts.length) return;
    // After a restart only the doubts say these were tried: keep them behind the untried ones.
    for (const [id, at] of doubts) {
      if (!triedAt.has(id)) triedAt.set(id, Math.min(at, deps.now()));
    }
    deps.setDoubts({});
  }

  async function run(): Promise<PreloadResult> {
    if (deps.now() < brokenUntil) return 'broken';
    const failed: string[] = [];
    let anyArrived = false;
    try {
      const result = await loop(failed, () => {
        anyArrived = true;
        clearDoubts();
      });
      if (anyArrived && result !== 'broken') report(failed);
      else reportDoubtful(failed);
      return result;
    } catch (err) {
      console.warn('Could not download the mixes ahead', err);
      return 'broken';
    }
  }

  return () => {
    running ??= run().finally(() => {
      running = null;
    });
    return running;
  };
}
