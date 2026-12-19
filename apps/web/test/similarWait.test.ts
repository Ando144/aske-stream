import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  registerSuggestionGate,
  suggestionStatus,
  waitForSuggestionReady,
} from '../src/player/suggestionGate';
import { waitForSuggestion, type SuggestionState } from '../src/similar/wait';

function setup(initial: SuggestionState, signal = new AbortController().signal) {
  let state = initial;
  const listeners = new Set<() => void>();
  const request = vi.fn();
  const deps = {
    state: () => state,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    request,
    signal,
    timeoutMs: 1000,
  };
  const set = (next: SuggestionState) => {
    state = next;
    listeners.forEach((l) => l());
  };
  return { deps, set, listeners, request };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('waitForSuggestion', () => {
  it('is ready at once without requesting', async () => {
    const t = setup('ready');
    await expect(waitForSuggestion('a', t.deps)).resolves.toBe('ready');
    expect(t.request).not.toHaveBeenCalled();
  });

  it('treats failed and missing as failed', async () => {
    await expect(waitForSuggestion('a', setup('failed').deps)).resolves.toBe('failed');
    await expect(waitForSuggestion('a', setup('missing').deps)).resolves.toBe('failed');
  });

  it('waits for the download and requests it once', async () => {
    const t = setup('pending');
    const result = waitForSuggestion('a', t.deps);
    t.set('pending');
    t.set('ready');
    await expect(result).resolves.toBe('ready');
    expect(t.request).toHaveBeenCalledTimes(1);
    expect(t.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reports a failure while waiting', async () => {
    const t = setup('pending');
    const result = waitForSuggestion('a', t.deps);
    t.set('failed');
    await expect(result).resolves.toBe('failed');
  });

  it('times out and cleans up', async () => {
    const t = setup('pending');
    const result = waitForSuggestion('a', t.deps);
    vi.advanceTimersByTime(1000);
    await expect(result).resolves.toBe('timeout');
    expect(t.listeners.size).toBe(0);
  });

  it('cancels on abort, also when already aborted', async () => {
    const controller = new AbortController();
    const t = setup('pending', controller.signal);
    const result = waitForSuggestion('a', t.deps);
    controller.abort();
    await expect(result).resolves.toBe('cancelled');
    expect(t.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    const late = setup('pending', controller.signal);
    await expect(waitForSuggestion('a', late.deps)).resolves.toBe('cancelled');
    expect(late.request).not.toHaveBeenCalled();
  });
});

describe('waitForSuggestion errors', () => {
  it('resolves failed if request throws', async () => {
    const t = setup('pending');
    t.request.mockImplementation(() => {
      throw new Error('boom');
    });
    await expect(waitForSuggestion('a', t.deps)).resolves.toBe('failed');
    expect(t.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('suggestion gate', () => {
  it('is neutral without a registered gate', async () => {
    registerSuggestionGate(null);
    expect(suggestionStatus('x')).toBe('none');
    await expect(waitForSuggestionReady('x', new AbortController().signal)).resolves.toBe('ready');
  });
});
