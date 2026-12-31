import { describe, expect, it } from 'vitest';
import {
  barFraction,
  formatHour,
  knownValues,
  niceMax,
  peakIndex,
  splitMinutes,
  tickIndices,
} from '../src/stats/chartScale';
import { buildInsights } from '../src/stats/insights';
import type { RecapPeriod } from '../src/stats/recap';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();

describe('niceMax and barFraction', () => {
  it('rounds the top of the scale up to a tidy number', () => {
    expect([1, 7, 23, 60, 61, 480].map(niceMax)).toEqual([1, 10, 25, 100, 100, 500]);
  });

  it('never divides by zero nor lets a bar out of the chart', () => {
    expect(niceMax(0)).toBe(1);
    expect(barFraction(0, niceMax(0))).toBe(0);
    expect(barFraction(5, 0)).toBe(0);
    expect(barFraction(12, 10)).toBe(1);
    expect(barFraction(-3, 10)).toBe(0);
    expect(barFraction(5, 10)).toBe(0.5);
  });
});

describe('tickIndices', () => {
  it('labels day 1 and every fifth day, for months of 28 and 31 days', () => {
    expect(tickIndices('day', 28)).toEqual([0, 4, 9, 14, 19, 24]);
    expect(tickIndices('day', 31)).toEqual([0, 4, 9, 14, 19, 24, 29]);
  });

  it('labels every other month, every weekday and every sixth hour', () => {
    expect(tickIndices('month', 12)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(tickIndices('weekday', 7)).toHaveLength(7);
    expect(tickIndices('hour', 24)).toEqual([0, 6, 12, 18]);
  });
});

describe('hours and durations', () => {
  it('writes an hour of the day', () => {
    expect([0, 8, 18].map(formatHour)).toEqual(['00:00', '08:00', '18:00']);
  });

  it('splits minutes into hours and minutes', () => {
    expect(splitMinutes(0)).toEqual({ hours: 0, minutes: 0 });
    expect(splitMinutes(59)).toEqual({ hours: 0, minutes: 59 });
    expect(splitMinutes(132)).toEqual({ hours: 2, minutes: 12 });
  });

  it('finds the highest bar, if any', () => {
    expect(peakIndex([0, 3, 9, 9])).toBe(2);
    expect(peakIndex([0, 0])).toBe(-1);
    expect(peakIndex([])).toBe(-1);
  });
});

describe('knownValues', () => {
  const series = (period: RecapPeriod) => buildInsights([], period, at(2026, 12, 30)).series;

  it('leaves out the days still to come and those before the history began', () => {
    const month = series({ kind: 'month', year: 2026, month: 12 });
    const values = knownValues(month, at(2026, 12, 3), at(2026, 12, 5));
    expect(values).toHaveLength(31);
    expect(values.slice(0, 6)).toEqual([null, null, 0, 0, 0, null]);
  });

  it('does the same with the months of a year', () => {
    const year = series({ kind: 'year', year: 2026 });
    const values = knownValues(year, at(2026, 11, 20), at(2026, 12, 5));
    expect(values).toEqual([...Array(10).fill(null), 0, 0]);
  });

  it('knows nothing without history', () => {
    const year = series({ kind: 'year', year: 2026 });
    expect(knownValues(year, null, at(2026, 12, 5)).every((v) => v === null)).toBe(true);
  });
});
