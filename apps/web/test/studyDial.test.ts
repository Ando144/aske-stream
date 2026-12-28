import { describe, expect, it } from 'vitest';
import {
  dialDrag,
  dialKey,
  dialParts,
  dialSnap,
  fitScale,
  minutesFromPoint,
} from '../src/study/dial';

/** Pointer offset from the centre that points at a minute of the turn (y grows downwards). */
function point(minute: number): [number, number] {
  const angle = (minute / 60) * 2 * Math.PI;
  return [Math.sin(angle) * 130, -Math.cos(angle) * 130];
}

/** Follows the pointer through several minutes of the turn, like a real drag. */
function drag(from: number, path: number[]): number[] {
  let position = from;
  return path.map((minute) => {
    position = dialDrag(...point(minute), position);
    return dialSnap(position);
  });
}

describe('dialParts', () => {
  it.each([
    [5, 0, 5 / 60],
    [25, 0, 25 / 60],
    [60, 0, 1],
    [90, 1, 0.5],
    [240, 3, 1],
  ])('splits %i minutes into laps and the rest', (minutes, laps, fraction) => {
    expect(dialParts(minutes)).toEqual({ laps, fraction });
  });

  it('is empty at zero', () => {
    expect(dialParts(0)).toEqual({ laps: 0, fraction: 0 });
  });
});

describe('minutesFromPoint', () => {
  it('reads the minutes clockwise from the top in steps of 5', () => {
    expect(minutesFromPoint(...point(15), 10)).toBe(15);
    expect(minutesFromPoint(...point(32), 30)).toBe(30);
  });

  it('goes from 55 to 65 crossing the top', () => {
    expect(minutesFromPoint(...point(5), 55)).toBe(65);
  });

  it('goes from 65 to 55 crossing the top', () => {
    expect(minutesFromPoint(...point(55), 65)).toBe(55);
  });

  it('stays at 240 when pushed past it', () => {
    expect(minutesFromPoint(...point(10), 240)).toBe(240);
  });

  it('stays at 5 when pushed below it', () => {
    expect(minutesFromPoint(...point(55), 5)).toBe(5);
  });
});

describe('dialDrag', () => {
  it('never jumps back however far the pointer goes past 240', () => {
    expect(drag(235, [0, 15, 30, 45, 0, 15])).toEqual([240, 240, 240, 240, 240, 240]);
  });

  it('never jumps up however far the pointer goes below 5', () => {
    expect(drag(10, [0, 45, 30, 15, 0, 45])).toEqual([5, 5, 5, 5, 5, 5]);
  });

  it('comes back after the overshoot is undone', () => {
    expect(drag(235, [0, 10, 0, 50])).toEqual([240, 240, 240, 230]);
  });
});

describe('dialKey', () => {
  it.each([
    ['ArrowLeft', 24],
    ['ArrowDown', 24],
    ['ArrowRight', 26],
    ['ArrowUp', 26],
    ['PageDown', 20],
    ['PageUp', 30],
    ['Home', 5],
    ['End', 240],
  ])('%s gives %i from 25', (key, expected) => {
    expect(dialKey(key, 25)).toBe(expected);
  });

  it('stops at the limits', () => {
    expect(dialKey('ArrowLeft', 5)).toBe(5);
    expect(dialKey('PageUp', 238)).toBe(240);
  });

  it('ignores other keys', () => {
    expect(dialKey('a', 25)).toBeNull();
  });
});

describe('fitScale', () => {
  it('shrinks what does not fit', () => {
    expect(fitScale(100, 200)).toBe(0.5);
  });

  it('never enlarges', () => {
    expect(fitScale(200, 100)).toBe(1);
  });

  it('leaves the size alone before anything is measured', () => {
    expect(fitScale(0, 100)).toBe(1);
    expect(fitScale(100, 0)).toBe(1);
  });
});
