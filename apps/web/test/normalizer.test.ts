import { beforeEach, describe, expect, it, vi } from 'vitest';

// runtime.ts builds a real <audio> element at import time; give it a tiny fake.
vi.hoisted(() => {
  class FakeAudio {
    volume = 1;
    muted = false;
    preload = '';
  }
  (globalThis as Record<string, unknown>).Audio = FakeAudio;
});

const analyze = vi.hoisted(() => ({
  cachedLoudness: vi.fn(),
  loudnessFor: vi.fn(),
}));
const prefs = vi.hoisted(() => ({ normalizeVolume: true }));
vi.mock('../src/stores/prefs', () => ({ usePrefs: { getState: () => prefs } }));
vi.mock('../src/audio/analyze', () => ({
  ...analyze,
  canMeasure: (s: string) => s.startsWith('blob:'),
}));

import { canMeasure } from '../src/audio/analyze';
import { currentNormGain, setNormGain } from '../src/player/gain';
import { normalizeFor } from '../src/player/normalizer';
import { rt } from '../src/player/runtime';

const LOUD = -10; // 8 dB above target -> gain ~0.398

beforeEach(() => {
  vi.clearAllMocks();
  setNormGain(1, 0);
  prefs.normalizeVolume = true;
  rt.loadedId = 'a';
});

describe('canMeasure', () => {
  it('only accepts blob: sources', () => {
    expect(canMeasure('blob:http://x/1')).toBe(true);
    expect(canMeasure('https://x/a.mp3')).toBe(false);
  });
});

describe('normalizeFor', () => {
  it('applies a cached value at once', async () => {
    analyze.cachedLoudness.mockResolvedValue(LOUD);
    await normalizeFor('a', 'https://x/a.mp3', false);
    expect(currentNormGain()).toBeCloseTo(0.398, 2);
    expect(analyze.loudnessFor).not.toHaveBeenCalled();
  });

  it('keeps gain 1 for an unmeasurable stream', async () => {
    analyze.cachedLoudness.mockResolvedValue(undefined);
    analyze.loudnessFor.mockResolvedValue(null);
    await normalizeFor('a', 'https://x/a.mp3', false);
    expect(currentNormGain()).toBe(1);
  });

  it('ignores a measurement that finishes after the song changed', async () => {
    analyze.cachedLoudness.mockResolvedValue(undefined);
    analyze.loudnessFor.mockImplementation(async () => {
      rt.loadedId = 'b';
      return LOUD;
    });
    await normalizeFor('a', 'blob:x', false);
    expect(currentNormGain()).toBe(1);
  });

  it('does nothing when the setting is off', async () => {
    prefs.normalizeVolume = false;
    analyze.cachedLoudness.mockResolvedValue(LOUD);
    await normalizeFor('a', 'blob:x', false);
    expect(currentNormGain()).toBe(1);
    expect(analyze.cachedLoudness).not.toHaveBeenCalled();
  });

  it('does nothing for podcasts', async () => {
    analyze.cachedLoudness.mockResolvedValue(LOUD);
    await normalizeFor('a', 'blob:x', true);
    expect(currentNormGain()).toBe(1);
  });
});
