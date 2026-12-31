import { describe, expect, it } from 'vitest';
import {
  advance,
  barFill,
  entrance,
  goTo,
  SCENE_MS,
  START,
  storyGate,
  tapStep,
} from '../src/stories/timeline';

describe('advance', () => {
  it('adds the time to the scene', () => {
    expect(advance(START, 1000, 3)).toEqual({ index: 0, elapsed: 1000 });
  });

  it('moves on after seven seconds', () => {
    expect(advance({ index: 0, elapsed: SCENE_MS - 10 }, 20, 3)).toEqual({ index: 1, elapsed: 0 });
  });

  it('stays on the last scene with its time full', () => {
    const last = { index: 2, elapsed: SCENE_MS - 10 };
    expect(advance(last, 5000, 3)).toEqual({ index: 2, elapsed: SCENE_MS });
  });
});

describe('goTo', () => {
  it('starts the asked scene from the beginning', () => {
    expect(goTo(1, 3)).toEqual({ index: 1, elapsed: 0 });
  });

  it('restarts the first one when going back from it and stays inside the deck', () => {
    expect(goTo(-1, 3)).toEqual(START);
    expect(goTo(3, 3).index).toBe(2);
  });
});

describe('barFill', () => {
  const at = { index: 1, elapsed: SCENE_MS / 2 };

  it('is full behind, partial on the scene and empty ahead', () => {
    expect([0, 1, 2].map((i) => barFill(at, i, false))).toEqual([1, 0.5, 0]);
  });

  it('does not run without animations', () => {
    expect([0, 1, 2].map((i) => barFill(at, i, true))).toEqual([1, 1, 0]);
  });
});

describe('entrance', () => {
  it('goes from 0 to 1, and is finished without animations', () => {
    expect(entrance(800, 1600, false)).toBe(0.5);
    expect(entrance(5000, 1600, false)).toBe(1);
    expect(entrance(0, 1600, true)).toBe(1);
  });
});

describe('tapStep', () => {
  it('goes back on the left third and on elsewhere', () => {
    expect(tapStep(20, 360)).toBe(-1);
    expect(tapStep(180, 360)).toBe(1);
    expect(tapStep(350, 360)).toBe(1);
  });
});

describe('storyGate', () => {
  const now = new Date(2027, 0, 1, 0, 5).getTime();

  it('lets a finished year in', () => {
    expect(storyGate('2026', true, now)).toEqual({ year: 2026 });
  });

  it('needs the Recap switched on', () => {
    expect(storyGate('2026', false, now)).toEqual({ why: 'consent' });
  });

  it('waits until the year is over', () => {
    const newYearsEve = new Date(2026, 11, 31, 23, 59).getTime();
    expect(storyGate('2026', true, newYearsEve)).toEqual({ why: 'early', year: 2026 });
  });

  it('rejects an address that is not a year', () => {
    expect(storyGate('abc', true, now)).toEqual({ why: 'noData' });
  });
});
