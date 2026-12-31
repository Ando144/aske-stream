import { describe, expect, it } from 'vitest';
import { readyRecap, yearAvailable } from '../src/stats/ready';

const at = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();

describe('readyRecap', () => {
  it('offers last month from day 1 to day 10', () => {
    const expected = { kind: 'month', key: 'm:2026-05', year: 2026, month: 5 };
    expect(readyRecap(['2026-05'], at(2026, 6, 1, 0, 0))).toEqual(expected);
    expect(readyRecap(['2026-05'], at(2026, 6, 10, 23, 59))).toEqual(expected);
    expect(readyRecap(['2026-05'], at(2026, 6, 11, 0, 0))).toBeNull();
  });

  it('offers nothing for a month without music', () => {
    expect(readyRecap([], at(2026, 6, 1))).toBeNull();
    expect(readyRecap(['2026-04', '2026-06'], at(2026, 6, 2))).toBeNull();
  });

  it('offers only the year during all of January', () => {
    const expected = { kind: 'year', key: 'y:2026', year: 2026 };
    expect(readyRecap(['2026-12'], at(2027, 1, 1, 0, 0))).toEqual(expected);
    expect(readyRecap(['2026-03'], at(2027, 1, 31, 23, 59))).toEqual(expected);
    expect(readyRecap(['2026-12'], at(2027, 2, 1))).toBeNull();
    expect(readyRecap(['2025-12'], at(2027, 1, 5))).toBeNull();
  });
});

describe('yearAvailable', () => {
  it('opens when the year is over, in local time', () => {
    expect(yearAvailable(2026, ['2026-12'], at(2026, 12, 31, 23, 59))).toBe(false);
    expect(yearAvailable(2026, ['2026-12'], at(2027, 1, 1, 0, 0))).toBe(true);
  });

  it('needs plays in that year and has no age limit', () => {
    expect(yearAvailable(2026, ['2027-01'], at(2027, 6, 1))).toBe(false);
    expect(yearAvailable(2020, ['2020-02'], at(2027, 6, 1))).toBe(true);
  });
});
