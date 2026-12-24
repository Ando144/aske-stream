export const SUGGESTION_WAIT_MS = 180_000;
/** Nobody is listening to a song of a mix being prepared, so it can take longer. */
export const MIX_WAIT_MS = 10 * 60_000;

export type WaitOutcome = 'ready' | 'failed' | 'timeout' | 'cancelled';
export type SuggestionState = 'ready' | 'pending' | 'failed' | 'missing';

export interface SuggestionWaitDeps {
  state(id: string): SuggestionState;
  subscribe(listener: () => void): () => void;
  /** Starts the download now if it has not started; idempotent. */
  request(id: string): void;
  signal: AbortSignal;
  timeoutMs: number;
}

const FINAL: Partial<Record<SuggestionState, WaitOutcome>> = {
  ready: 'ready',
  failed: 'failed',
  missing: 'failed',
};

/** Resolves once the suggestion is downloaded, failed/missing, timed out or aborted. Never rejects. */
export function waitForSuggestion(id: string, deps: SuggestionWaitDeps): Promise<WaitOutcome> {
  const { signal } = deps;
  if (signal.aborted) return Promise.resolve('cancelled');
  const initial = FINAL[deps.state(id)];
  if (initial) return Promise.resolve(initial);

  return new Promise<WaitOutcome>((resolve) => {
    let unsubscribe = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (outcome: WaitOutcome) => {
      unsubscribe();
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      resolve(outcome);
    };
    const onAbort = () => finish('cancelled');
    signal.addEventListener('abort', onAbort);
    timer = setTimeout(() => finish('timeout'), deps.timeoutMs);
    unsubscribe = deps.subscribe(() => {
      const outcome = FINAL[deps.state(id)];
      if (outcome) finish(outcome);
    });
    try {
      deps.request(id);
    } catch {
      finish('failed');
    }
  });
}
