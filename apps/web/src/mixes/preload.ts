import type { WaitOutcome } from '../similar/wait';

const MAX_ATTEMPTS = 2;

export interface PreloadDeps {
  /** New songs of the mixes still without audio, today's first. Read again before each one. */
  pending(): readonly string[];
  enabled(): boolean;
  /** `undefined` when the phone does not say: counts as no. */
  onWifi(): boolean | undefined;
  online(): boolean;
  /** Downloads the user asked for go first. */
  userDownloading(): boolean;
  mayRunNow(): Promise<boolean>;
  download(id: string): Promise<WaitOutcome>;
}

async function mayDownload(deps: PreloadDeps): Promise<boolean> {
  // The only slow check goes first, so the others are fresh when the download starts.
  if (!(await deps.mayRunNow())) return false;
  return deps.enabled() && deps.onWifi() === true && deps.online() && !deps.userDownloading();
}

/**
 * Downloads ahead one song at a time. Calling it while it runs joins that run, and each song is
 * tried at most twice per session.
 */
export function createPreloader(deps: PreloadDeps): () => Promise<void> {
  const attempts = new Map<string, number>();
  let running: Promise<void> | null = null;

  async function loop() {
    while (await mayDownload(deps)) {
      const id = deps.pending().find((x) => (attempts.get(x) ?? 0) < MAX_ATTEMPTS);
      if (!id) return;
      attempts.set(id, (attempts.get(id) ?? 0) + 1);
      // A download that never ends would hold up every other one.
      if ((await deps.download(id)) === 'timeout') return;
    }
  }

  return () => {
    running ??= loop()
      .catch((err: unknown) => console.warn('Could not download the mixes ahead', err))
      .finally(() => {
        running = null;
      });
    return running;
  };
}
