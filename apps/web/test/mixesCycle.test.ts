import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  currentKey,
  fromV1,
  isComplete,
  isCurrent,
  keptDoubts,
  MAX_FAILS,
  MIN_SONGS,
  missingIds,
  nextKey,
  promote,
  shouldPrepare,
  withFailures,
  withoutGone,
  type AudioOf,
  type AudioState,
} from '../src/mixes/cycle';
import type { Mix, NextMix } from '../src/mixes/types';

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

const next = (over: Partial<NextMix> = {}): NextMix => ({
  kind: 'daily',
  key: '2026-12-24',
  builtAt: 1,
  ids: ['a', 'sg-b', 'c', 'sg-d'],
  newIds: ['sg-b', 'sg-d'],
  fails: {},
  ...over,
});

const audio =
  (over: Record<string, AudioState> = {}): AudioOf =>
  (id) =>
    over[id] ?? 'ready';

describe('keys', () => {
  it('names today and this week', () => {
    expect(currentKey('daily', local(2026, 12, 24))).toBe('2026-12-24');
    expect(currentKey('weekly', local(2026, 12, 24))).toBe('2026-12-21');
  });

  it.each([
    ['the spring clock change', [2026, 3, 28], '2026-03-29', '2026-03-30'],
    ['the autumn clock change', [2026, 10, 24], '2026-10-25', '2026-10-26'],
    ['a Sunday', [2026, 12, 27], '2026-12-28', '2026-12-28'],
    ['a new year', [2026, 12, 31], '2027-01-01', '2027-01-04'],
  ] as const)('names tomorrow and next Monday (%s)', (_, [y, m, d], tomorrow, monday) => {
    for (const now of [local(y, m, d, 0, 0), local(y, m, d, 23, 59)]) {
      expect(nextKey('daily', now)).toBe(tomorrow);
      expect(nextKey('weekly', now)).toBe(monday);
    }
  });

  it('knows whether a mix is still the current one', () => {
    const now = local(2026, 12, 24);
    expect(isCurrent(next(), now)).toBe(true);
    expect(isCurrent(next(), local(2026, 12, 25))).toBe(false);
    expect(isCurrent(next({ kind: 'weekly', key: '2026-12-21' }), now)).toBe(true);
    expect(isCurrent(undefined, now)).toBe(false);
  });
});

describe('shouldPrepare', () => {
  const weekly = next({ kind: 'weekly', key: '2026-12-21' });

  it('always prepares the daily one', () => {
    expect(shouldPrepare('daily', next(), local(2026, 12, 24))).toBe(true);
    expect(shouldPrepare('daily', undefined, local(2026, 12, 24))).toBe(true);
  });

  it('prepares the weekly one from Friday on, or when the visible one is old', () => {
    for (let day = 21; day <= 24; day++) {
      expect(shouldPrepare('weekly', weekly, local(2026, 12, day))).toBe(false);
    }
    for (let day = 25; day <= 27; day++) {
      expect(shouldPrepare('weekly', weekly, local(2026, 12, day))).toBe(true);
    }
    expect(shouldPrepare('weekly', weekly, local(2026, 12, 28))).toBe(true);
    expect(shouldPrepare('weekly', undefined, local(2026, 12, 22))).toBe(true);
  });
});

describe('audio of a mix', () => {
  it('drops the deleted songs, keeping the object when there are none', () => {
    const mix = next();
    expect(withoutGone(mix, audio({ a: 'missing' }))).toBe(mix);
    const trimmed = withoutGone(mix, audio({ a: 'gone', 'sg-b': 'gone' }));
    expect(trimmed).toEqual({ ...mix, ids: ['c', 'sg-d'], newIds: ['sg-d'] });
  });

  it('lists what is missing', () => {
    expect(missingIds(next(), audio({ 'sg-d': 'missing', a: 'gone' }))).toEqual(['sg-d']);
  });

  it('is not complete while a song is missing', () => {
    expect(isComplete(next(), audio({ c: 'missing' }))).toBe(false);
  });

  it('is complete when the only songs without audio were deleted', () => {
    expect(isComplete(next(), audio({ c: 'gone' }))).toBe(true);
  });

  it('needs a minimum of songs', () => {
    expect(MIN_SONGS).toBe(3);
    expect(isComplete(next(), audio({ a: 'gone', c: 'gone' }))).toBe(false);
  });
});

describe('withFailures', () => {
  it('drops a song at the second failure', () => {
    expect(MAX_FAILS).toBe(2);
    const once = withFailures(next(), ['sg-b']);
    expect(once.ids).toEqual(next().ids);
    expect(once.fails).toEqual({ 'sg-b': 1 });
    const twice = withFailures(once, ['sg-b']);
    expect(twice.ids).toEqual(['a', 'c', 'sg-d']);
    expect(twice.newIds).toEqual(['sg-d']);
    expect(twice.fails).toEqual({});
  });

  it('counts on a visible mix too', () => {
    const { fails: _fails, ...visible } = next();
    const once = withFailures(visible as Mix, ['a']);
    expect(once.fails).toEqual({ a: 1 });
    expect(withFailures(once, ['a']).ids).toEqual(['sg-b', 'c', 'sg-d']);
  });

  it('ignores songs of other mixes', () => {
    const mix = next();
    expect(withFailures(mix, ['other'])).toBe(mix);
  });
});

describe('keptDoubts', () => {
  it('keeps the times of the songs that are still in a mix', () => {
    expect(keptDoubts({ a: 5, 'sg-b': 7, other: 9 }, [next()])).toEqual({ a: 5, 'sg-b': 7 });
    expect(keptDoubts({ a: 5 }, [])).toEqual({});
  });

  it.each([undefined, null, 'x', 3, { a: 'x' }, { a: null }, { a: NaN }])(
    'accepts missing or broken data: %j',
    (saved) => {
      expect(keptDoubts(saved, [next()])).toEqual({});
    },
  );
});

describe('promote', () => {
  it('turns the next mix into today’s', () => {
    const now = local(2026, 12, 28);
    const { fails: _fails, ...rest } = next({ fails: { a: 1 } });
    expect(promote(next({ fails: { a: 1 } }), now)).toStrictEqual({
      ...rest,
      key: '2026-12-28',
      builtAt: now,
    });
  });
});

describe('fromV1', () => {
  const now = local(2026, 12, 24);
  const old = (over: Partial<Mix> = {}) => ({
    kind: 'daily',
    key: '2026-12-20',
    builtAt: 5,
    ids: ['a', 'sg-b'],
    newIds: ['sg-b'],
    pendingNew: true,
    ...over,
  });

  it('takes the daily mix and this week’s as next ones', () => {
    const weekly = old({ kind: 'weekly', key: '2026-12-21' });
    const result = fromV1({ home: 'device', mixes: { daily: old(), weekly } }, now);
    expect(result.daily).toStrictEqual({
      kind: 'daily',
      key: '2026-12-20',
      builtAt: 5,
      ids: ['a', 'sg-b'],
      newIds: ['sg-b'],
      fails: {},
    });
    expect(result.weekly?.key).toBe('2026-12-21');
  });

  it('throws away the weekly mix of another week', () => {
    const weekly = old({ kind: 'weekly', key: '2026-12-14' });
    expect(fromV1({ mixes: { weekly } }, now)).toEqual({});
  });

  it.each([
    undefined,
    null,
    'x',
    {},
    { mixes: null },
    { mixes: { daily: null } },
    { mixes: { daily: { key: '2026-12-24' } } },
    { mixes: { daily: old({ ids: [] }) } },
    { mixes: { daily: old({ ids: [1] as never }) } },
    { mixes: { daily: old({ newIds: null as never }) } },
  ])('accepts broken or empty data: %j', (saved) => {
    expect(fromV1(saved, now)).toEqual({});
  });
});
