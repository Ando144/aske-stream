import { describe, expect, it } from 'vitest';
import { sanitizeTelemetryExtra } from '@aske/shared/telemetryExtra';
import type { PlayRecord, RecapPeriod } from '../src/stats/recap';
import { buildHabits } from '../src/telemetry/habits';

const DECEMBER: RecapPeriod = { kind: 'month', year: 2026, month: 12 };
const MIN = 60_000;
// Monday, 14 December 2026, 09:00 local time.
const MONDAY_9 = new Date(2026, 11, 14, 9).getTime();

function listen(startedAt: number, listenedSec: number, extra: Partial<PlayRecord> = {}) {
  return {
    id: String(startedAt),
    trackId: 'a',
    title: 'Song',
    artist: 'Band',
    album: '',
    startedAt,
    listenedSec,
    durationSec: 300,
    skipped: false,
    ...extra,
  };
}

describe('buildHabits', () => {
  it('returns zeros without listens', () => {
    expect(buildHabits([], DECEMBER, {})).toEqual({
      month: '2026-12',
      hours: Array(24).fill(0),
      weekdays: Array(7).fill(0),
      sessions: 0,
      sessionMinutes: 0,
      longestSessionMinutes: 0,
      offlineMinutes: 0,
      features: {},
    });
  });

  it('counts two sessions when listens are 11 minutes apart', () => {
    const records = [listen(MONDAY_9, 300), listen(MONDAY_9 + 16 * MIN, 300)];
    expect(buildHabits(records, DECEMBER, {}).sessions).toBe(2);
  });

  it('counts one session when listens are 5 minutes apart, whatever their order', () => {
    const records = [listen(MONDAY_9 + 10 * MIN, 300), listen(MONDAY_9, 300)];
    const habits = buildHabits(records, DECEMBER, {});
    expect(habits.sessions).toBe(1);
    expect(habits.sessionMinutes).toBe(15);
    expect(habits.longestSessionMinutes).toBe(15);
  });

  it('buckets by local hour and Monday-based weekday, rounding at the end', () => {
    const sunday = new Date(2026, 11, 13, 23).getTime();
    const records = [listen(MONDAY_9, 90), listen(MONDAY_9 + 2 * MIN, 90), listen(sunday, 120)];
    const habits = buildHabits(records, DECEMBER, {});
    expect(habits.hours[9]).toBe(3);
    expect(habits.hours[23]).toBe(2);
    expect(habits.weekdays[0]).toBe(3);
    expect(habits.weekdays[6]).toBe(2);
  });

  it('ignores skips and listens outside the period', () => {
    const records = [
      listen(MONDAY_9, 300, { skipped: true }),
      listen(new Date(2026, 10, 30, 12).getTime(), 300),
    ];
    expect(buildHabits(records, DECEMBER, {}).sessions).toBe(0);
  });

  it('adds up offline minutes; old records count as online', () => {
    const records = [listen(MONDAY_9, 180, { offline: true }), listen(MONDAY_9 + 5 * MIN, 300)];
    expect(buildHabits(records, DECEMBER, {}).offlineMinutes).toBe(3);
  });

  it('is accepted by the shared sanitizer', () => {
    const habits = buildHabits([listen(MONDAY_9, 300)], DECEMBER, { radio: 2 });
    const device = {
      os: 'linux',
      osVersion: '',
      model: '',
      browser: 'firefox',
      browserVersion: '',
    };
    const profile = {
      tracks: 1,
      playlists: 0,
      homes: ['device'],
      language: 'es',
      groups: 0,
      device,
    };
    const extra = { profile, habits: [habits], errors: [] };
    expect(sanitizeTelemetryExtra(extra, MONDAY_9)?.habits).toEqual([habits]);
  });
});
