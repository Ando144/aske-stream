import { describe, expect, it, vi } from 'vitest';
import type { PlayRecord } from '../src/stats/recap';
import { buildDays, detailFrom } from '../src/telemetry/detail';

vi.mock('../src/stores/stats', () => ({ detailAllowed: () => true }));

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();
const play = (startedAt: number, extra: Partial<PlayRecord> = {}): PlayRecord => ({
  id: String(startedAt),
  trackId: 'a',
  title: 'Song',
  artist: 'Band',
  album: '',
  startedAt,
  listenedSec: 180,
  durationSec: 180,
  skipped: false,
  ...extra,
});

describe('buildDays', () => {
  it('adds up each local day, with skips apart and no song names', () => {
    const days = buildDays([
      play(at(16, 0, 5)),
      play(at(15, 23, 55), { offline: true }),
      play(at(15, 12)),
      play(at(15, 13), { skipped: true, listenedSec: 5 }),
    ]);
    expect(days).toEqual([
      { day: '2026-12-15', minutes: 6, plays: 2, skipped: 1, offlineMinutes: 3 },
      { day: '2026-12-16', minutes: 3, plays: 1, skipped: 0, offlineMinutes: 0 },
    ]);
  });

  it('never sends more days than the Hub accepts', () => {
    const records = Array.from({ length: 60 }, (_, i) => play(at(16 - i, 12)));
    const days = buildDays(records);
    expect(days).toHaveLength(35);
    expect(days.at(-1)?.day).toBe('2026-12-16');
  });
});

describe('detailFrom', () => {
  it('goes back to the day before the last report, 35 days at most', () => {
    expect(detailFrom(at(15, 18), at(16, 12))).toBe(at(14, 0));
    expect(detailFrom(at(-60, 0), at(16, 12))).toBe(at(16 - 34, 0));
    expect(detailFrom(null, at(16, 12))).toBe(at(16 - 34, 0));
  });
});
