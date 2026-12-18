import { describe, expect, it } from 'vitest';
import {
  clampCrossfade,
  effectiveCrossfade,
  fadeIn,
  fadeOut,
  hasNextSong,
  shouldStartCrossfade,
  type CrossfadeCheck,
} from '../src/audio/crossfade';

const base: CrossfadeCheck = {
  seconds: 6,
  currentTime: 95,
  duration: 100,
  isPodcast: false,
  repeat: 'off',
  hasNext: true,
  offline: false,
  streamed: true,
  alreadyStarted: false,
};

describe('clampCrossfade', () => {
  it('rounds, clamps and rejects invalid values', () => {
    expect(clampCrossfade(5.6)).toBe(6);
    expect(clampCrossfade(-1)).toBe(0);
    expect(clampCrossfade(30)).toBe(12);
    expect(clampCrossfade(Number.NaN)).toBe(0);
  });
});

describe('effectiveCrossfade', () => {
  it('limits to a third of the duration', () => {
    expect(effectiveCrossfade(12, 30)).toBe(10);
    expect(effectiveCrossfade(6, 2)).toBe(0);
    expect(effectiveCrossfade(6, Infinity)).toBe(0);
    expect(effectiveCrossfade(6, 0)).toBe(0);
  });
});

describe('shouldStartCrossfade', () => {
  it('starts when the remaining time fits', () => {
    expect(shouldStartCrossfade(base)).toBe(true);
    expect(shouldStartCrossfade({ ...base, currentTime: 50 })).toBe(false);
  });
  it('is blocked by every forbidding condition', () => {
    expect(shouldStartCrossfade({ ...base, seconds: 0 })).toBe(false);
    expect(shouldStartCrossfade({ ...base, isPodcast: true })).toBe(false);
    expect(shouldStartCrossfade({ ...base, repeat: 'one' })).toBe(false);
    expect(shouldStartCrossfade({ ...base, hasNext: false })).toBe(false);
    expect(shouldStartCrossfade({ ...base, offline: true })).toBe(false);
    expect(shouldStartCrossfade({ ...base, alreadyStarted: true })).toBe(false);
    expect(shouldStartCrossfade({ ...base, currentTime: 99.8 })).toBe(false);
  });
  it('allows offline when the source is local', () => {
    expect(shouldStartCrossfade({ ...base, offline: true, streamed: false })).toBe(true);
  });
});

describe('fade curves', () => {
  it('has the right endpoints and equal power', () => {
    expect(fadeIn(0)).toBeCloseTo(0);
    expect(fadeIn(1)).toBeCloseTo(1);
    expect(fadeOut(0)).toBeCloseTo(1);
    expect(fadeOut(1)).toBeCloseTo(0);
    expect(fadeIn(0.3) ** 2 + fadeOut(0.3) ** 2).toBeCloseTo(1);
    expect(fadeIn(-1)).toBeCloseTo(0);
    expect(fadeOut(2)).toBeCloseTo(0);
  });
});

describe('hasNextSong', () => {
  const ctx = { queue: [], context: ['a', 'b'], index: 1, repeat: 'off' as const };
  it('looks at the queue and the context', () => {
    expect(hasNextSong({ ...ctx, queue: ['x'] })).toBe(true);
    expect(hasNextSong(ctx)).toBe(false);
    expect(hasNextSong({ ...ctx, repeat: 'all' })).toBe(true);
  });
});
