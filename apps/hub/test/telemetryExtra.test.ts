import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { utcMonthKey } from '@aske/shared/groups';
import type {
  TelemetryExtra,
  TelemetryHabits,
  TelemetryProfile,
} from '@aske/shared/telemetryExtra';
import { cleanup } from '../src/cleanup';
import type { HubAppEnv } from '../src/env';
import { sha256Hex } from '../src/lib/crypto';
import { D1TelemetryRepo } from '../src/telemetry/repo';
import { telemetryRoutes } from '../src/telemetry/routes';
import { createTestD1 } from './sqliteD1';

const key = '1'.padStart(64, '0');
const thisMonth = utcMonthKey(Date.now());
const EXTRA_TABLES = ['telemetry_profiles', 'telemetry_habits', 'telemetry_error_details'];

const profile = (tracks = 10): TelemetryProfile => ({
  tracks,
  playlists: 2,
  homes: ['device'],
  language: 'es',
  groups: 1,
  device: {
    os: 'android',
    osVersion: '14',
    model: 'Pixel 7',
    browser: 'webview',
    browserVersion: '',
  },
});
const habits = (month: string, sessions = 1): TelemetryHabits => ({
  month,
  hours: Array<number>(24).fill(1),
  weekdays: Array<number>(7).fill(2),
  sessions,
  sessionMinutes: 24,
  longestSessionMinutes: 24,
  offlineMinutes: 3,
  features: { radio: 2 },
});
const extra = (tracks = 10, sessions = 1): TelemetryExtra => ({
  profile: profile(tracks),
  habits: [habits(thisMonth, sessions)],
  errors: [{ area: 'play', cause: 'network', count: 2 }],
});
const basic = {
  appVersion: '0.11.0',
  platform: 'android',
  months: [{ month: thisMonth, minutes: 3, plays: 1, topTracks: [], topArtists: [] }],
  errors: {},
};

function setup() {
  const db = createTestD1();
  const d1 = db as unknown as D1Database;
  const app = new Hono<HubAppEnv>();
  app.route('/', telemetryRoutes);
  const call = (method: string, body?: unknown) =>
    app.request(
      '/',
      {
        method,
        headers: { 'X-Device-Key': key },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      { DB: d1 },
    );
  const count = (table: string) => db.rows(`SELECT * FROM ${table}`).length;
  return { db, d1, call, count, repo: new D1TelemetryRepo(d1) };
}

describe('extended telemetry reception', () => {
  it('writes nothing extended for a report from an old app', async () => {
    const { call, count } = setup();
    expect((await call('POST', basic)).status).toBe(204);
    expect(EXTRA_TABLES.map(count)).toEqual([0, 0, 0]);
  });

  it('stores the extra, overwrites profile and habits and adds up details', async () => {
    const { db, call, repo } = setup();
    expect((await call('POST', { ...basic, extra: extra() })).status).toBe(204);
    expect((await call('POST', { ...basic, extra: extra(20, 5) })).status).toBe(204);
    const hash = await sha256Hex(key);
    expect(await repo.listProfiles()).toEqual([
      { hash, profile: profile(20), updatedAt: expect.any(Number) },
    ]);
    expect(await repo.habitsSince(thisMonth)).toEqual([{ hash, habits: habits(thisMonth, 5) }]);
    expect(db.rows('SELECT area, cause, count FROM telemetry_error_details')).toEqual([
      { area: 'play', cause: 'network', count: 4 },
    ]);
  });

  it('keeps the basic report when the extra is invalid', async () => {
    const { call, count } = setup();
    expect((await call('POST', { ...basic, extra: { profile: 'nope' } })).status).toBe(204);
    expect(count('telemetry_months')).toBe(1);
    expect(EXTRA_TABLES.map(count)).toEqual([0, 0, 0]);
  });

  it('erases the six tables', async () => {
    const { call, count } = setup();
    const tables = [...EXTRA_TABLES, 'telemetry_installs', 'telemetry_months', 'telemetry_errors'];
    await call('POST', { ...basic, errors: { play: 1 }, extra: extra() });
    expect(tables.map(count)).toEqual([1, 1, 1, 1, 1, 1]);
    expect((await call('DELETE')).status).toBe(204);
    expect(tables.map(count)).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe('extended telemetry repo', () => {
  it('never reuses a label, not even the highest one', async () => {
    const { repo } = setup();
    for (const hash of ['a', 'b', 'c']) await repo.upsertInstall(hash, 'web', '0.11.0', 1);
    await repo.erase('b');
    expect(await repo.upsertInstall('d', 'web', '0.11.0', 2)).toBe('new');
    await repo.erase('d');
    await repo.upsertInstall('e', 'web', '0.11.0', 3);
    expect((await repo.listInstalls()).map((i) => [i.hash, i.label])).toEqual([
      ['a', 1],
      ['c', 3],
      ['e', 5],
    ]);
  });

  it('gives label 4 after deleting install 2 of 3', async () => {
    const { repo } = setup();
    for (const hash of ['a', 'b', 'c']) await repo.upsertInstall(hash, 'web', '0.11.0', 1);
    await repo.erase('b');
    await repo.upsertInstall('d', 'web', '0.11.0', 2);
    expect((await repo.listInstalls()).find((i) => i.hash === 'd')?.label).toBe(4);
  });

  it('filters habits by month and error details by day', async () => {
    const { repo } = setup();
    await repo.putHabits('a', habits('2026-09'), 1);
    await repo.putHabits('a', habits('2026-11'), 1);
    expect(await repo.habitsSince('2026-10')).toEqual([{ hash: 'a', habits: habits('2026-11') }]);
    const detail = { area: 'save', cause: 'auth', count: 3 } as const;
    await repo.addErrorDetails('a', '2026-11-01', '0.11.0', [detail]);
    await repo.addErrorDetails('a', '2026-12-10', '0.11.0', [detail]);
    expect(await repo.errorDetailsSince('2026-12-01')).toEqual([
      { hash: 'a', day: '2026-12-10', version: '0.11.0', ...detail },
    ]);
  });
});

describe('extended telemetry cleanup', () => {
  const now = Date.UTC(2026, 11, 16);
  const detail = [{ area: 'play', cause: 'other', count: 1 }] as const;

  it('drops habits from 14 months ago and details from 91 days ago', async () => {
    const { db, d1, repo } = setup();
    await repo.upsertInstall('live', 'web', '0.11.0', now);
    await repo.putHabits('live', habits('2025-10'), now);
    await repo.putHabits('live', habits('2025-12'), now);
    await repo.addErrorDetails('live', '2026-09-16', '0.11.0', [...detail]);
    await repo.addErrorDetails('live', '2026-09-17', '0.11.0', [...detail]);
    await cleanup({ DB: d1 }, now);
    expect(db.rows('SELECT month FROM telemetry_habits')).toEqual([{ month: '2025-12' }]);
    expect(db.rows('SELECT day FROM telemetry_error_details')).toEqual([{ day: '2026-09-17' }]);
  });

  it('drops the profile after 13 months without use, with the rest of the install', async () => {
    const { d1, count, repo } = setup();
    await repo.upsertInstall('idle', 'web', '0.11.0', Date.UTC(2025, 10, 15));
    await repo.putProfile('idle', profile(), now);
    await repo.putHabits('idle', habits('2026-12'), now);
    await repo.addErrorDetails('idle', '2026-12-15', '0.11.0', [...detail]);
    await cleanup({ DB: d1 }, now);
    expect(EXTRA_TABLES.map(count)).toEqual([0, 0, 0]);
  });

  it('keeps the profile of an install used within 13 months', async () => {
    const { d1, count, repo } = setup();
    await repo.upsertInstall('live', 'web', '0.11.0', Date.UTC(2025, 11, 17));
    await repo.putProfile('live', profile(), now);
    await cleanup({ DB: d1 }, now);
    expect(count('telemetry_profiles')).toBe(1);
  });
});
