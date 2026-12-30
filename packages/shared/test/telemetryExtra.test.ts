import { describe, expect, it } from 'vitest';
import {
  TELEMETRY_ERROR_CAUSES,
  TELEMETRY_FEATURES,
  sanitizeTelemetryExtra,
} from '../src/telemetryExtra';

const now = Date.UTC(2026, 11, 16);
const device = {
  os: 'android',
  osVersion: '14',
  model: 'Pixel 7',
  browser: 'webview',
  browserVersion: '131',
};
const profile = {
  tracks: 120,
  playlists: 4,
  homes: ['drive', 'device'],
  language: 'eu',
  groups: 2,
  device,
};
const habits = (month = '2026-12') => ({
  month,
  hours: Array<number>(24).fill(3),
  weekdays: Array<number>(7).fill(10),
  sessions: 5,
  sessionMinutes: 70,
  longestSessionMinutes: 30,
  offlineMinutes: 12,
  features: { radio: 2, study: 1 },
});
const detail = { area: 'play', cause: 'network', count: 3 };
const extra = { profile, habits: [habits()], errors: [detail] };

const withProfile = (patch: object) => ({ ...extra, profile: { ...profile, ...patch } });
const withDevice = (patch: object) => withProfile({ device: { ...device, ...patch } });
const withHabits = (patch: object) => ({ ...extra, habits: [{ ...habits(), ...patch }] });
const withErrors = (errors: unknown) => ({ ...extra, errors });
const clean = (raw: unknown) => sanitizeTelemetryExtra(raw, now);

describe('sanitizeTelemetryExtra', () => {
  it('keeps a valid extra, also without habits or errors', () => {
    expect(clean(extra)).toEqual(extra);
    const bare = { profile, habits: [], errors: [] };
    expect(clean(bare)).toEqual(bare);
  });

  it('exposes the enums in contract order', () => {
    expect(TELEMETRY_FEATURES).toEqual([
      'radio',
      'podcast',
      'jam_host',
      'jam_join',
      'study',
      'youtube_download',
      'similar',
      'similar_saved',
      'mix',
      'share',
      'widget',
      'android_auto',
    ]);
    expect(TELEMETRY_ERROR_CAUSES).toEqual([
      'offline',
      'network',
      'auth',
      'not_found',
      'storage_full',
      'format',
      'youtube_changed',
      'other',
    ]);
  });

  it('drops unknown fields at every level', () => {
    const raw = {
      ...withDevice({ serial: 'abc' }),
      email: 'x',
      errors: [{ ...detail, message: 'secret' }],
    };
    expect(clean(raw)).toEqual(extra);
  });

  it('drops unknown features', () => {
    const out = clean(withHabits({ features: { radio: 2, teleport: 9 } }));
    expect(out?.habits[0]?.features).toEqual({ radio: 2 });
  });

  it('turns an unknown cause into other', () => {
    const out = clean(withErrors([{ ...detail, cause: 'solar_flare' }]));
    expect(out?.errors).toEqual([{ ...detail, cause: 'other' }]);
  });

  it('merges causes that only collide after normalizing', () => {
    const out = clean(
      withErrors([
        { ...detail, cause: 'solar_flare' },
        { ...detail, cause: 'other', count: 2 },
      ]),
    );
    expect(out?.errors).toEqual([{ area: 'play', cause: 'other', count: 5 }]);
  });

  it('turns unknown os and browser into other', () => {
    const out = clean(withDevice({ os: 'haiku', browser: 'netscape' }));
    expect(out?.profile.device).toMatchObject({ os: 'other', browser: 'other' });
  });

  it.each(['osVersion', 'model', 'browserVersion'])('blanks an invalid %s', (key) => {
    const out = clean(withDevice({ [key]: '<script>' }));
    expect(out?.profile.device).toEqual({ ...device, [key]: '' });
  });

  it.each([
    ['not an object', 'x'],
    ['null', null],
    ['missing profile', { habits: [], errors: [] }],
    ['fractional tracks', withProfile({ tracks: 1.5 })],
    ['too many tracks', withProfile({ tracks: 1_000_001 })],
    ['negative playlists', withProfile({ playlists: -1 })],
    ['too many groups', withProfile({ groups: 11 })],
    ['empty homes', withProfile({ homes: [] })],
    ['repeated homes', withProfile({ homes: ['drive', 'drive'] })],
    ['unknown home', withProfile({ homes: ['ftp'] })],
    ['unknown language', withProfile({ language: 'fr' })],
    ['device not an object', withProfile({ device: 'phone' })],
    ['os not text', withDevice({ os: 3 })],
    ['browser not text', withDevice({ browser: null })],
    ['model not text', withDevice({ model: 7 })],
    ['habits not a list', { ...extra, habits: {} }],
    ['habit not an object', { ...extra, habits: [1] }],
    ['23 hours', withHabits({ hours: Array(23).fill(0) })],
    ['8 weekdays', withHabits({ weekdays: Array(8).fill(0) })],
    ['fractional hour', withHabits({ hours: Array(24).fill(0.5) })],
    ['sparse hours', withHabits({ hours: Array(24) })],
    ['weekday over max', withHabits({ weekdays: Array(7).fill(44_641) })],
    ['sessions over max', withHabits({ sessions: 100_001 })],
    ['sessionMinutes over max', withHabits({ sessionMinutes: 44_641 })],
    ['negative longest', withHabits({ longestSessionMinutes: -1 })],
    ['offline not a number', withHabits({ offlineMinutes: '3' })],
    ['features not an object', withHabits({ features: [] })],
    ['fractional feature', withHabits({ features: { radio: 1.2 } })],
    ['invalid month', withHabits({ month: 'nope' })],
    ['future month', withHabits({ month: '2027-03' })],
    ['ancient month', withHabits({ month: '2020-01' })],
    ['repeated months', { ...extra, habits: [habits(), habits()] }],
    ['three months', { ...extra, habits: [habits(), habits('2026-11'), habits('2026-10')] }],
    ['errors not a list', withErrors({})],
    ['error not an object', withErrors([null])],
    ['unknown area', withErrors([{ ...detail, area: 'sing' }])],
    ['cause not text', withErrors([{ ...detail, cause: 4 }])],
    ['count over max', withErrors([{ ...detail, count: 100_001 }])],
    ['repeated area and cause', withErrors([detail, detail])],
    ['eleven details', withErrors(Array(11).fill(detail))],
  ])('rejects %s', (_name, raw) => {
    expect(clean(raw)).toBeNull();
  });
});
