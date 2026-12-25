import { describe, expect, it } from 'vitest';
import { visibleRange, WINDOW_MIN_ROWS, windowSlots } from '../src/lib/windowing';

const at = (scrolled: number, count = 2500) =>
  visibleRange({ count, rowHeight: 60, listTop: 300 - scrolled, viewHeight: 800 });

describe('visibleRange', () => {
  it('draws short lists whole', () => {
    expect(at(0, WINDOW_MIN_ROWS)).toEqual({ start: 0, end: WINDOW_MIN_ROWS });
    expect(at(5000, 3)).toEqual({ start: 0, end: 3 });
  });

  it('covers the screen at every scroll position, with few rows', () => {
    const bottom = 300 + 2500 * 60 - 800;
    for (let scrolled = 0; scrolled <= bottom; scrolled += 137) {
      const { start, end } = at(scrolled);
      expect(start * 60).toBeLessThanOrEqual(Math.max(0, scrolled - 300));
      expect(end * 60).toBeGreaterThanOrEqual(Math.min(2500 * 60, scrolled - 300 + 800));
      expect(end - start).toBeLessThan(WINDOW_MIN_ROWS);
    }
  });

  it('reaches the last row', () => {
    expect(at(300 + 2500 * 60 - 800).end).toBe(2500);
  });

  it('still draws rows when the list is outside the screen', () => {
    const above = at(1_000_000, 100);
    expect(above.end).toBe(100);
    expect(above.start).toBeLessThan(above.end);
    const below = visibleRange({ count: 100, rowHeight: 60, listTop: 9000, viewHeight: 800 });
    expect(below.start).toBe(0);
    expect(below.end).toBeGreaterThan(0);
  });
});

describe('windowSlots', () => {
  const range = { start: 3, end: 5 };

  it('leaves the space of the rows not drawn', () => {
    expect(windowSlots(range, 9)).toEqual([
      { gap: 'before', rows: 3 },
      { row: 3 },
      { row: 4 },
      { gap: 'after', rows: 4 },
    ]);
    expect(windowSlots({ start: 0, end: 2 }, 2)).toEqual([{ row: 0 }, { row: 1 }]);
    expect(windowSlots({ start: 0, end: 0 }, 0)).toEqual([]);
  });

  it('keeps the pinned row in its place, above, below or inside the range', () => {
    expect(windowSlots(range, 9, 1)).toEqual([
      { gap: 'before', rows: 1 },
      { row: 1 },
      { gap: 'middle', rows: 1 },
      { row: 3 },
      { row: 4 },
      { gap: 'after', rows: 4 },
    ]);
    expect(windowSlots(range, 9, 8)).toEqual([
      { gap: 'before', rows: 3 },
      { row: 3 },
      { row: 4 },
      { gap: 'middle', rows: 3 },
      { row: 8 },
    ]);
    expect(windowSlots(range, 9, 4)).toEqual(windowSlots(range, 9));
  });

  it('always adds up to the whole list, and ignores a pinned row that is gone', () => {
    for (let pinned = -1; pinned <= 9; pinned++) {
      const total = windowSlots(range, 9, pinned).reduce(
        (sum, slot) => sum + ('gap' in slot ? slot.rows : 1),
        0,
      );
      expect(total).toBe(9);
    }
    expect(windowSlots(range, 9, -1)).toEqual(windowSlots(range, 9));
  });
});
