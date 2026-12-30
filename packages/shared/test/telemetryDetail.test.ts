import { describe, expect, it } from 'vitest';
import { sanitizeTelemetryDetail, sanitizeTelemetrySetup } from '../src/telemetryDetail';

const NOW = Date.UTC(2026, 11, 16, 23);
const day = (key: string, extra = {}) => ({
  day: key,
  minutes: 30,
  plays: 10,
  skipped: 1,
  offlineMinutes: 0,
  ...extra,
});
const detail = (days: unknown[], successes: unknown = { download: 2 }) =>
  sanitizeTelemetryDetail({ days, successes }, NOW);

describe('sanitizeTelemetryDetail', () => {
  it('keeps only the known fields', () => {
    expect(detail([day('2026-12-17', { title: 'Song' })], { download: 2, other: 1 })).toEqual({
      days: [day('2026-12-17')],
      successes: { download: 2 },
    });
  });

  it.each([
    ['a date that does not exist', [day('2026-11-31')]],
    ['a day too old', [day('2026-11-01')]],
    ['a day in the future', [day('2026-12-19')]],
    ['more minutes than a day has', [day('2026-12-16', { minutes: 1441 })]],
    ['negative plays', [day('2026-12-16', { plays: -1 })]],
    ['a repeated day', [day('2026-12-16'), day('2026-12-16')]],
    ['too many days', Array.from({ length: 36 }, () => day('2026-12-16'))],
  ])('refuses %s', (_name, days) => {
    expect(detail(days)).toBeNull();
  });
});

describe('sanitizeTelemetrySetup', () => {
  const setup = {
    songs: { device: 3, drive: 0, cloudflare: 1 },
    offlineSongs: 2,
    crossfadeSeconds: 4,
    mixes: true,
    learning: false,
  };
  it('accepts a complete one and refuses the rest', () => {
    expect(sanitizeTelemetrySetup({ ...setup, extra: 1 })).toEqual(setup);
    expect(sanitizeTelemetrySetup({ ...setup, mixes: 'yes' })).toBeNull();
    expect(sanitizeTelemetrySetup({ ...setup, songs: { device: 3 } })).toBeNull();
    expect(sanitizeTelemetrySetup(undefined)).toBeNull();
  });
});
