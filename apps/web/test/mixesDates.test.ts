import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, dayKey, weekKey } from '../src/mixes/dates';

// A zone with daylight saving time: in 2026 it changes on 29 March and 25 October.
const previousTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Europe/Madrid';
});
afterAll(() => {
  if (previousTz === undefined) delete process.env.TZ;
  else process.env.TZ = previousTz;
});

const local = (year: number, month: number, day: number, hour = 12, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).getTime();

describe('dayKey', () => {
  it('uses the local date, not UTC', () => {
    expect(dayKey(local(2026, 12, 23, 0, 0))).toBe('2026-12-23');
    expect(dayKey(local(2026, 12, 23, 23, 59))).toBe('2026-12-23');
  });

  it('pads month and day', () => {
    expect(dayKey(local(2027, 1, 5))).toBe('2027-01-05');
  });
});

describe('weekKey', () => {
  it('is the Monday of that week', () => {
    for (let day = 21; day <= 27; day++) {
      expect(weekKey(local(2026, 12, day))).toBe('2026-12-21');
    }
  });

  it.each([
    ['a plain week', [2026, 12, 20], '2026-12-14', '2026-12-21'],
    ['the spring clock change', [2026, 3, 29], '2026-03-23', '2026-03-30'],
    ['the autumn clock change', [2026, 10, 25], '2026-10-19', '2026-10-26'],
    ['a new year', [2027, 1, 3], '2026-12-28', '2027-01-04'],
  ] as const)('changes between Sunday 23:59 and Monday 00:00 (%s)', (_, sunday, before, after) => {
    const [year, month, day] = sunday;
    expect(weekKey(local(year, month, day, 23, 59))).toBe(before);
    expect(weekKey(local(year, month, day + 1, 0, 0))).toBe(after);
  });

  it('keeps the week across 31 December', () => {
    expect(weekKey(local(2027, 1, 1))).toBe('2026-12-28');
  });
});

describe('addDays', () => {
  it.each([
    ['the spring clock change', [2026, 3, 28], '2026-03-29'],
    ['the autumn clock change', [2026, 10, 24], '2026-10-25'],
    ['a new year', [2026, 12, 31], '2027-01-01'],
  ] as const)('moves one calendar day (%s)', (_, [year, month, day], expected) => {
    expect(dayKey(addDays(local(year, month, day, 23, 59), 1))).toBe(expected);
    expect(dayKey(addDays(local(year, month, day, 0, 0), 1))).toBe(expected);
  });
});
