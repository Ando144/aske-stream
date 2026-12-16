import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { TELEMETRY_LIMITS } from '@aske/shared/telemetry';
import { utcMonthKey } from '@aske/shared/groups';
import { cleanup } from '../src/cleanup';
import type { HubAppEnv } from '../src/env';
import { HubHttpError } from '../src/lib/http';
import { sha256Hex } from '../src/lib/crypto';
import { D1TelemetryRepo } from '../src/telemetry/repo';
import { telemetryRoutes } from '../src/telemetry/routes';
import { createTestD1 } from './sqliteD1';

const key = (n: number) => n.toString(16).padStart(64, '0');
const thisMonth = utcMonthKey(Date.now());

function report(plays = 3, errors: Record<string, number> = { play: 2 }) {
  return {
    appVersion: '0.10.0',
    platform: 'android',
    months: [{ month: thisMonth, minutes: plays * 3, plays, topTracks: [], topArtists: [] }],
    errors,
  };
}

function setup() {
  const db = createTestD1();
  const app = new Hono<HubAppEnv>();
  app.route('/hub/v1/telemetry', telemetryRoutes);
  app.onError((err, c) =>
    err instanceof HubHttpError
      ? c.json({ error: err.code }, err.status)
      : c.json({ error: 'internal_error' }, 500),
  );
  const call = (method: string, device: string | null, body?: unknown, ip = '1.1.1.1') =>
    app.request(
      '/hub/v1/telemetry',
      {
        method,
        headers: { 'CF-Connecting-IP': ip, ...(device === null ? {} : { 'X-Device-Key': device }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      { DB: db as unknown as D1Database },
    );
  const post = (n: number, body: unknown = report(), ip?: string) => call('POST', key(n), body, ip);
  return { db, call, post };
}

describe('POST /hub/v1/telemetry', () => {
  it('stores the report under the hash of the key, never the key or the IP', async () => {
    const { db, post } = setup();
    expect((await post(1)).status).toBe(204);
    const hash = await sha256Hex(key(1));
    for (const table of ['telemetry_installs', 'telemetry_months', 'telemetry_errors']) {
      expect(db.rows(`SELECT install_hash FROM ${table}`)).toEqual([{ install_hash: hash }]);
    }
    const all = JSON.stringify(
      ['telemetry_installs', 'telemetry_months', 'telemetry_errors', 'rate_limits'].map((t) =>
        db.rows(`SELECT * FROM ${t}`),
      ),
    );
    expect(all).not.toContain(key(1));
    expect(all).not.toContain('1.1.1.1');
  });

  it('replaces the month and adds up the errors of the day', async () => {
    const { db, post } = setup();
    await post(1);
    expect((await post(1, report(7, { play: 3 }))).status).toBe(204);
    const months = db.rows<{ stats_json: string }>('SELECT stats_json FROM telemetry_months');
    expect(months).toHaveLength(1);
    expect(JSON.parse(months[0]!.stats_json).plays).toBe(7);
    expect(db.rows('SELECT kind, count FROM telemetry_errors')).toEqual([
      { kind: 'play', count: 5 },
    ]);
  });

  it('requires a valid device key', async () => {
    const { call } = setup();
    expect((await call('POST', null, report())).status).toBe(400);
    expect((await call('POST', 'short', report())).status).toBe(400);
    expect((await call('DELETE', null)).status).toBe(400);
  });

  it('rejects an invalid report and an oversized body', async () => {
    const { post } = setup();
    expect((await post(1, { nope: true })).status).toBe(400);
    expect((await post(1, { ...report(), pad: 'x'.repeat(33 * 1024) })).status).toBe(413);
  });

  it('limits uploads to 12 per hour and IP', async () => {
    const { post } = setup();
    for (let i = 0; i < 12; i++) expect((await post(1)).status).toBe(204);
    expect((await post(1)).status).toBe(429);
  });

  it('limits new installs per IP and day, leaving nothing behind', async () => {
    const { db, post } = setup();
    for (let i = 1; i <= 5; i++) expect((await post(i)).status).toBe(204);
    expect((await post(6)).status).toBe(429);
    expect(db.rows('SELECT * FROM telemetry_installs')).toHaveLength(5);
    expect((await post(1)).status).toBe(204);
  });

  it('refuses new installs over the cap but keeps serving known ones', async () => {
    const { db, post } = setup();
    expect((await post(1)).status).toBe(204);
    db.rows(
      `WITH RECURSIVE seq(n) AS (SELECT 2 UNION ALL SELECT n + 1 FROM seq WHERE n < ?)
       INSERT INTO telemetry_installs SELECT 'h' || n, n, 'web', '0.10.0', 0, 0 FROM seq`,
      TELEMETRY_LIMITS.maxInstalls,
    );
    const res = await post(2);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'telemetry_full' });
    expect(db.rows('SELECT COUNT(*) AS n FROM telemetry_installs')).toEqual([
      { n: TELEMETRY_LIMITS.maxInstalls },
    ]);
    expect((await post(1)).status).toBe(204);
  });
});

describe('DELETE /hub/v1/telemetry', () => {
  it('erases everything of that key only, and is idempotent', async () => {
    const { db, call, post } = setup();
    await post(1);
    await post(2);
    expect((await call('DELETE', key(1))).status).toBe(204);
    expect((await call('DELETE', key(1))).status).toBe(204);
    const hash = await sha256Hex(key(2));
    for (const table of ['telemetry_installs', 'telemetry_months', 'telemetry_errors']) {
      expect(db.rows(`SELECT install_hash FROM ${table}`)).toEqual([{ install_hash: hash }]);
    }
  });

  it('is rate limited to 20 per 10 minutes', async () => {
    const { call } = setup();
    for (let i = 0; i < 20; i++) expect((await call('DELETE', key(1))).status).toBe(204);
    expect((await call('DELETE', key(1))).status).toBe(429);
  });
});

describe('D1TelemetryRepo', () => {
  it('assigns stable labels and serves the panel queries', async () => {
    const repo = new D1TelemetryRepo(createTestD1() as unknown as D1Database);
    expect(await repo.upsertInstall('a', 'web', '0.9.0', 10)).toBe('new');
    expect(await repo.upsertInstall('b', 'android', '0.10.0', 20)).toBe('new');
    expect(await repo.upsertInstall('a', 'android', '0.10.0', 30)).toBe('known');
    expect(await repo.countInstalls()).toBe(2);
    expect(await repo.listInstalls()).toEqual([
      { hash: 'a', label: 1, platform: 'android', version: '0.10.0', firstSeen: 10, lastSeen: 30 },
      { hash: 'b', label: 2, platform: 'android', version: '0.10.0', firstSeen: 20, lastSeen: 20 },
    ]);
    const stats = { month: '2026-11', minutes: 1, plays: 1, topTracks: [], topArtists: [] };
    await repo.putMonth('a', stats, 30);
    await repo.putMonth('a', { ...stats, month: '2026-09' }, 30);
    expect(await repo.monthsSince('2026-10')).toEqual([
      { hash: 'a', month: '2026-11', statsJson: JSON.stringify(stats) },
    ]);
    await repo.addErrors('a', '2026-12-10', '0.10.0', { play: 2, save: 0 });
    await repo.addErrors('b', '2026-12-11', '0.10.0', { play: 4 });
    await repo.addErrors('b', '2026-10-01', '0.10.0', { download: 9 });
    expect(await repo.errorRowsSince('2026-12-01')).toEqual([
      { hash: 'a', day: '2026-12-10', kind: 'play', version: '0.10.0', count: 2 },
      { hash: 'b', day: '2026-12-11', kind: 'play', version: '0.10.0', count: 4 },
    ]);
  });
});

describe('telemetry cleanup', () => {
  it('drops idle installs with their rows, old months and old errors', async () => {
    const db = createTestD1();
    const d1 = db as unknown as D1Database;
    const repo = new D1TelemetryRepo(d1);
    const now = Date.UTC(2026, 11, 16);
    const stats = (month: string) => ({
      month,
      minutes: 1,
      plays: 1,
      topTracks: [],
      topArtists: [],
    });
    await repo.upsertInstall('idle', 'web', '0.10.0', Date.UTC(2025, 10, 15));
    await repo.putMonth('idle', stats('2026-12'), now);
    await repo.addErrors('idle', '2026-12-15', '0.10.0', { play: 1 });
    await repo.upsertInstall('live', 'web', '0.10.0', now);
    await repo.putMonth('live', stats('2025-11'), now);
    await repo.putMonth('live', stats('2025-12'), now);
    await repo.addErrors('live', '2026-09-16', '0.10.0', { play: 1 });
    await repo.addErrors('live', '2026-09-17', '0.10.0', { play: 1 });
    await cleanup({ DB: d1 }, now);
    expect(db.rows('SELECT install_hash FROM telemetry_installs')).toEqual([
      { install_hash: 'live' },
    ]);
    expect(db.rows('SELECT install_hash, month FROM telemetry_months')).toEqual([
      { install_hash: 'live', month: '2025-12' },
    ]);
    expect(db.rows('SELECT install_hash, day FROM telemetry_errors')).toEqual([
      { install_hash: 'live', day: '2026-09-17' },
    ]);
  });
});
