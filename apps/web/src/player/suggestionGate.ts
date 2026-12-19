import type { WaitOutcome } from '../similar/wait';

/** none = not a suggestion, or already downloaded. */
export type GateStatus = 'none' | 'pending' | 'failed';

export interface SuggestionGate {
  status(id: string): GateStatus;
  wait(id: string, signal: AbortSignal): Promise<WaitOutcome>;
}

// The suggestions store registers itself here so the player does not import it.
let current: SuggestionGate | null = null;

export function registerSuggestionGate(gate: SuggestionGate | null): void {
  current = gate;
}

export function suggestionStatus(id: string): GateStatus {
  return current?.status(id) ?? 'none';
}

export function waitForSuggestionReady(id: string, signal: AbortSignal): Promise<WaitOutcome> {
  return current ? current.wait(id, signal) : Promise.resolve('ready');
}
