import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildInsights } from '../src/stats/insights';
import type { PlayRecord, RecapPeriod } from '../src/stats/recap';

const previousTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Europe/Madrid';
});
afterAll(() => {
  if (previousTz === undefined) delete process.env.TZ;
  else process.env.TZ = previousTz;
});

const at = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();

let seq = 0;
function play(startedAt: number, over: Partial<PlayRecord> = {}): PlayRecord {
  seq += 1;
  return {
    id: `r${seq}`,
    trackId: 't',
    title: 'Song',
    artist: 'Band',
    album: 'Record',
    startedAt,
    listenedSec: 600,
    durationSec: 600,
    skipped: false,
    ...over,
  };
}

const month = (year: number, m: number): RecapPeriod => ({ kind: 'month', year, month: m });
const year = (y: number): RecapPeriod => ({ kind: 'year', year: y });
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('buildInsights', () => {
  it('is empty for a month without any history', () => {
    const r = buildInsights([], month(2026, 6), at(2026, 7, 5));
    expect(r.recap.plays).toBe(0);
    expect(r.hours).toEqual(Array(24).fill(0));
    expect(r.weekdays).toEqual(Array(7).fill(0));
    expect(r.series).toHaveLength(30);
    expect(r.series[0]).toEqual({ key: '2026-06-01', minutes: 0 });
    expect(r.topAlbums).toEqual([]);
    expect(r).toMatchObject({
      averageMinutes: 0,
      countedDays: 0,
      previous: null,
      discoveries: null,
      firstRecordAt: null,
      partial: false,
    });
  });

  it('places a single day in the hour, weekday and day series', () => {
    // 2026-06-01 is a Monday.
    const records = [play(at(2026, 6, 1, 9)), play(at(2026, 6, 1, 22), { skipped: true })];
    const r = buildInsights(records, month(2026, 6), at(2026, 6, 1, 23));
    expect(r.hours[9]).toBe(10);
    expect(sum(r.hours)).toBe(10);
    expect(r.weekdays).toEqual([10, 0, 0, 0, 0, 0, 0]);
    expect(r.series[0]).toEqual({ key: '2026-06-01', minutes: 10 });
    expect(r).toMatchObject({ countedDays: 1, averageMinutes: 10, partial: false });
    expect(r.firstRecordAt).toBe(at(2026, 6, 1, 9));
  });

  it('counts a partial year from the first record, in months', () => {
    const records = [play(at(2026, 12, 22), { listenedSec: 6000 })];
    const r = buildInsights(records, year(2026), at(2027, 1, 3));
    expect(r.series).toHaveLength(12);
    expect(r.series[11]).toEqual({ key: '2026-12', minutes: 100 });
    expect(r).toMatchObject({ countedDays: 10, averageMinutes: 10, partial: true });
    expect(r.previous).toBeNull();
    expect(r.discoveries).toBeNull();
  });

  it('counts calendar days across both clock changes', () => {
    const records = [play(at(2026, 1, 1, 0, 30)), play(at(2026, 3, 29, 3, 30))];
    const march = buildInsights(records, month(2026, 3), at(2026, 4, 2));
    expect(march.countedDays).toBe(31);
    expect(march.series).toHaveLength(31);
    expect(march.series[28]).toEqual({ key: '2026-03-29', minutes: 10 });
    expect(march.hours[3]).toBe(10);
    const october = buildInsights(records, month(2026, 10), at(2026, 10, 26, 0, 5));
    expect(october.countedDays).toBe(26);
  });

  it('compares a period in progress with the same days of the previous one', () => {
    const records = [
      play(at(2026, 4, 1)),
      play(at(2026, 5, 3), { listenedSec: 1200 }),
      play(at(2026, 5, 20), { listenedSec: 6000 }),
      play(at(2026, 6, 2), { listenedSec: 1800 }),
    ];
    // The history starts on May 3, so it does not cover the first days of May.
    const r = buildInsights(records.slice(1), month(2026, 6), at(2026, 6, 10));
    expect(r.countedDays).toBe(10);
    expect(r.previous).toBeNull();
    const covered = buildInsights(
      [play(at(2026, 4, 30), { listenedSec: 60 }), ...records.slice(1)],
      month(2026, 6),
      at(2026, 6, 10),
    );
    expect(covered.previous).toEqual({ minutes: 20, changePct: 50 });
  });

  it('never goes past the end of a shorter previous period', () => {
    const records = [play(at(2026, 2, 1)), play(at(2026, 3, 1)), play(at(2026, 3, 31))];
    const r = buildInsights(records, month(2026, 3), at(2026, 4, 5));
    expect(r.previous).toEqual({ minutes: 10, changePct: 100 });
  });

  it('has no comparison when nothing was played in the previous days', () => {
    const records = [play(at(2026, 4, 1)), play(at(2026, 6, 2))];
    expect(buildInsights(records, month(2026, 6), at(2026, 6, 10)).previous).toBeNull();
  });

  it('counts only first listens ever as discoveries', () => {
    const records = [
      play(at(2026, 4, 1), { title: 'Old', artist: 'Band' }),
      play(at(2026, 5, 1), { title: 'Skipped before', artist: 'Other', skipped: true }),
      play(at(2026, 6, 2), { title: 'old ', artist: 'BAND' }),
      play(at(2026, 6, 3), { title: 'New', artist: 'Band' }),
      play(at(2026, 6, 4), { title: 'Skipped before', artist: 'Other' }),
      play(at(2026, 6, 5), { title: 'A', artist: 'Fresh' }),
      play(at(2026, 6, 6), { title: 'A', artist: 'Fresh' }),
      play(at(2026, 6, 7), { title: 'Nameless', artist: '' }),
    ];
    const r = buildInsights(records, month(2026, 6), at(2026, 7, 1));
    expect(r.discoveries).toEqual({ tracks: 4, artists: 2, topArtist: 'Fresh' });
  });

  it('needs 30 days of earlier history for discoveries', () => {
    const now = at(2026, 7, 1);
    const short = [play(at(2026, 5, 3)), play(at(2026, 6, 3))];
    expect(buildInsights(short, month(2026, 6), now).discoveries).toBeNull();
    const enough = [play(at(2026, 5, 2, 23)), play(at(2026, 6, 3))];
    expect(buildInsights(enough, month(2026, 6), now).discoveries).toEqual({
      tracks: 0,
      artists: 0,
      topArtist: null,
    });
  });

  it('keeps up to 25 tops and leaves out records without album', () => {
    const records = Array.from({ length: 30 }, (_, i) =>
      play(at(2026, 6, 1, 10, i), { title: `S${i}`, artist: `A${i}`, album: `D${i}` }),
    );
    records.push(play(at(2026, 6, 2), { album: ' ' }), play(at(2026, 6, 3), { album: '' }));
    records.push(play(at(2026, 6, 4), { title: 'S7b', artist: 'A7', album: 'd7' }));
    const r = buildInsights(records, month(2026, 6), at(2026, 7, 1));
    expect(r.recap.topTracks).toHaveLength(25);
    expect(r.recap.topArtists).toHaveLength(25);
    expect(r.topAlbums).toHaveLength(25);
    expect(r.topAlbums[0]).toEqual({ album: 'D7', artist: 'A7', plays: 2, minutes: 20 });
    expect(r.topAlbums.map((a) => a.album.trim())).not.toContain('');
  });

  it('ignores records after the period', () => {
    const r = buildInsights([play(at(2026, 7, 1, 0, 0))], month(2026, 6), at(2026, 7, 2));
    expect(r).toMatchObject({ countedDays: 0, firstRecordAt: null, partial: false });
  });
});
