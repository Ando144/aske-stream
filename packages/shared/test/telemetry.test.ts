import { describe, expect, it } from 'vitest';
import { LIMITS } from '../src/index';
import { sanitizeTelemetryReport } from '../src/telemetry';

const now = Date.UTC(2026, 11, 16);
const month = (key = '2026-12', title = 'Song') => ({
  month: key,
  minutes: 9,
  plays: 3,
  topTracks: [{ title, artist: 'Artist', plays: 3, minutes: 9 }],
  topArtists: [{ artist: 'Artist', plays: 3, minutes: 9 }],
});
const report = {
  appVersion: '0.10.0',
  platform: 'android',
  months: [month()],
  errors: { play: 2 },
};

describe('sanitizeTelemetryReport', () => {
  it('accepts a valid report, also without months or errors', () => {
    expect(sanitizeTelemetryReport(report, now)).toEqual(report);
    const empty = { appVersion: '1.2.3-beta.1', platform: 'web', months: [], errors: {} };
    expect(sanitizeTelemetryReport(empty, now)).toEqual(empty);
  });

  it('trims texts and drops unknown fields', () => {
    const raw = { ...report, extra: 'x', months: [month('2026-12', 'a'.repeat(5000))] };
    const out = sanitizeTelemetryReport(raw, now);
    expect(out?.months[0]?.topTracks[0]?.title).toHaveLength(LIMITS.titleMax);
    expect(out).not.toHaveProperty('extra');
  });

  it('keeps a valid extra', () => {
    const extra = {
      profile: {
        tracks: 1,
        playlists: 0,
        homes: ['device'],
        language: 'es',
        groups: 0,
        device: { os: 'linux', osVersion: '', model: '', browser: 'firefox', browserVersion: '' },
      },
      habits: [],
      errors: [{ area: 'save', cause: 'auth', count: 1 }],
    };
    expect(sanitizeTelemetryReport({ ...report, extra }, now)).toEqual({ ...report, extra });
  });

  it.each([null, {}, 'x', { profile: {} }])('drops only an invalid extra (%j)', (extra) => {
    const out = sanitizeTelemetryReport({ ...report, extra }, now);
    expect(out).toEqual(report);
    expect(out).not.toHaveProperty('extra');
  });

  it.each([
    ['not an object', null],
    ['odd version', { ...report, appVersion: 'v1' }],
    ['long version', { ...report, appVersion: `1.2.3-${'a'.repeat(30)}` }],
    ['unknown platform', { ...report, platform: 'ios' }],
    ['months not a list', { ...report, months: {} }],
    ['invalid month', { ...report, months: [{ month: 'nope' }] }],
    ['future month', { ...report, months: [month('2027-03')] }],
    ['ancient month', { ...report, months: [month('2020-01')] }],
    ['repeated months', { ...report, months: [month(), month()] }],
    ['three months', { ...report, months: [month(), month('2026-11'), month('2026-10')] }],
    ['errors missing', { ...report, errors: undefined }],
    ['errors as array', { ...report, errors: [] }],
    ['unknown kind', { ...report, errors: { other: 1 } }],
    ['fractional count', { ...report, errors: { play: 1.5 } }],
    ['negative count', { ...report, errors: { save: -1 } }],
    ['count over max', { ...report, errors: { download: 10_001 } }],
  ])('rejects %s', (_name, raw) => {
    expect(sanitizeTelemetryReport(raw, now)).toBeNull();
  });
});
