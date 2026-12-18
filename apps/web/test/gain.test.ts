import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// runtime.ts builds a real <audio> element at import time; give it a tiny fake.
vi.hoisted(() => {
  class FakeAudio {
    volume = 1;
    muted = false;
    preload = '';
  }
  (globalThis as unknown as { Audio: unknown }).Audio = FakeAudio;
});
import { audio } from '../src/player/runtime';
import {
  currentNormGain,
  effectiveVolume,
  initVolume,
  setFadeGain,
  setNormGain,
  setUserVolume,
} from '../src/player/gain';

describe('gain', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setFadeGain(1);
    setNormGain(1, 0);
    initVolume(1);
  });
  afterEach(() => vi.useRealTimers());

  it('multiplies and clamps', () => {
    expect(effectiveVolume(0.8, 0.5, 1)).toBeCloseTo(0.4);
    expect(effectiveVolume(2, 2, 2)).toBe(1);
    expect(effectiveVolume(-1, 1, 1)).toBe(0);
  });

  it('writes the effective volume to the element', () => {
    setUserVolume(0.8);
    setNormGain(0.5, 0);
    expect(audio.volume).toBeCloseTo(0.4);
  });

  it('ramps and cancels the previous ramp', () => {
    setNormGain(0.5, 1000);
    vi.advanceTimersByTime(500);
    expect(currentNormGain()).toBeGreaterThan(0.5);
    expect(currentNormGain()).toBeLessThan(1);
    setNormGain(1, 0);
    vi.advanceTimersByTime(2000);
    expect(currentNormGain()).toBe(1);
  });

  it('reaches the target at the end of the ramp', () => {
    setNormGain(0.5, 1000);
    vi.advanceTimersByTime(1000);
    expect(currentNormGain()).toBeCloseTo(0.5);
  });
});
