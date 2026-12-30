import { describe, expect, it } from 'vitest';
import {
  correctionFor,
  fadeStartAt,
  handoverGains,
  inPrepareZone,
  isAligned,
  leadInAt,
} from '../src/audio/handover';

describe('alignment correction', () => {
  it('is aligned within 30 ms and keeps the main rate', () => {
    expect(isAligned(0.03)).toBe(true);
    expect(isAligned(-0.031)).toBe(false);
    expect(correctionFor(0.02, 1.5, true)).toEqual({ jump: false, rate: 1.5 });
  });

  it('slows down when ahead and speeds up when behind', () => {
    expect(correctionFor(0.05, 1, true)).toEqual({ jump: false, rate: 0.9 });
    expect(correctionFor(-0.05, 1, true)).toEqual({ jump: false, rate: 1.1 });
  });

  it('never moves the rate more than 25 % from the main one', () => {
    expect(correctionFor(0.4, 2, true)).toEqual({ jump: false, rate: 1.5 });
    expect(correctionFor(-0.4, 2, true)).toEqual({ jump: false, rate: 2.5 });
  });

  it('jumps beyond half a second, only if it has not jumped yet', () => {
    expect(correctionFor(-0.6, 1, true)).toEqual({ jump: true });
    expect(correctionFor(-0.6, 1, false)).toEqual({ jump: false, rate: 1.25 });
  });
});

describe('handover', () => {
  it('crosses both gains in a straight line that adds up to 1', () => {
    expect(handoverGains(0)).toEqual({ main: 1, tail: 0 });
    expect(handoverGains(0.25)).toEqual({ main: 0.75, tail: 0.25 });
    expect(handoverGains(3)).toEqual({ main: 0, tail: 1 });
  });

  it('places the fade and its silent lead-in at the end of the song', () => {
    expect(fadeStartAt(30, 4)).toBeCloseTo(25.88);
    expect(leadInAt(30, 4)).toBeCloseTo(24.38);
    expect(leadInAt(3, 1)).toBeCloseTo(0.38);
    expect(leadInAt(2, 1)).toBe(0);
  });

  it('prepares from 6 s before the fade while a second is left', () => {
    expect(inPrepareZone(19.9, 30, 4)).toBe(false);
    expect(inPrepareZone(20, 30, 4)).toBe(true);
    expect(inPrepareZone(29, 30, 4)).toBe(true);
    expect(inPrepareZone(29.1, 30, 4)).toBe(false);
    expect(inPrepareZone(0, NaN, 4)).toBe(false);
  });
});
