import { beforeEach, describe, expect, it, vi } from 'vitest';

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
import { effectiveVolume, initVolume, setFadeGain, setUserVolume } from '../src/player/gain';

describe('gain', () => {
  beforeEach(() => {
    setFadeGain(1);
    initVolume(1);
  });

  it('multiplies and clamps', () => {
    expect(effectiveVolume(0.8, 0.5)).toBeCloseTo(0.4);
    expect(effectiveVolume(2, 2)).toBe(1);
    expect(effectiveVolume(-1, 1)).toBe(0);
  });

  it('writes the user volume times the fade to the element', () => {
    setUserVolume(0.8);
    expect(audio.volume).toBeCloseTo(0.8);
    setFadeGain(0.5);
    expect(audio.volume).toBeCloseTo(0.4);
  });
});
