import { describe, expect, it } from 'vitest';
import { visibleRange, WINDOW_MIN_ROWS } from '../src/lib/windowing';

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
