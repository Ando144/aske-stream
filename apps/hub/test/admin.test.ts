import { describe, expect, it, vi } from 'vitest';
import type { MonthStats } from '@aske/shared/groups';
import type { AdminStats } from '@aske/shared/telemetry';
import { buildAdminStats } from '../src/admin/stats';
import { D1TelemetryRepo } from '../src/telemetry/repo';
import { createTestD1 } from './sqliteD1';

vi.mock('cloudflare:workers', () => ({ DurableObject: class {} }));
const { default: worker } = await import('../src/index');

const ADMIN_KEY = 'test-admin-key-0123456789abcdefgh';
const NOW = Date.UTC(2026, 11, 16);
const DAY = 24 * 3600 * 1000;

function month(key: string, plays: number, title = 'Song', artist = 'Band'): MonthStats {
  const minutes = plays * 3;
  return {
    month: key,
    minutes,
    plays,
    topTracks: [{ title, artist, plays, minutes }],
    topArtists: [{ artist, plays, minutes }],
  };
}

function setup(adminKey: string | undefined = ADMIN_KEY) {
  const db = createTestD1();
  const d1 = db as unknown as D1Database;
  const env = { DB: d1, ADMIN_KEY: adminKey };
  const request = (path: string, init: RequestInit = {}) =>
    worker.fetch(new Request(`https://hub.test${path}`, init), env);
  const stats = (key: string | null = ADMIN_KEY, query = '', ip = '1.1.1.1') =>
    request(`/hub/v1/admin/stats${query}`, {
      headers: {
        'CF-Connecting-IP': ip,
        ...(key === null ? {} : { Authorization: `Bearer ${key}` }),
      },
    });
  return { repo: new D1TelemetryRepo(d1), request, stats };
}

describe('GET /hub/v1/admin/stats access', () => {
  it('answers 401 without a key or with a wrong one', async () => {
    const { stats } = setup();
    expect((await stats(null)).status).toBe(401);
    expect((await stats('wrong')).status).toBe(401);
  });

  it('answers 429 after 10 failures from an IP, even with the right key', async () => {
    const { stats } = setup();
    for (let i = 0; i < 10; i++) expect((await stats('wrong')).status).toBe(401);
    expect((await stats('wrong')).status).toBe(429);
    expect((await stats()).status).toBe(429);
    expect((await stats(ADMIN_KEY, '', '2.2.2.2')).status).toBe(200);
  });

  it('does not count successful reads as failures', async () => {
    const { stats } = setup();
    for (let i = 0; i < 15; i++) expect((await stats()).status).toBe(200);
  });

  it.each([undefined, '', 'too-short'])('answers 503 with ADMIN_KEY = %j', async (configured) => {
    const { request } = setup(configured ?? '');
    const res = await request('/hub/v1/admin/stats');
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'admin_disabled' });
  });

  it('rejects an invalid month', async () => {
    const { stats } = setup();
    expect((await stats(ADMIN_KEY, '?month=2026-13')).status).toBe(400);
  });
});

describe('admin stats', () => {
  it('builds totals, tops, users, history and errors', async () => {
    const { repo } = setup();
    await repo.upsertInstall('hash-a', 'android', '0.10.0', NOW - 40 * DAY);
    await repo.upsertInstall('hash-b', 'web', '0.9.7', NOW - 10 * DAY);
    await repo.upsertInstall('hash-c', 'android', '0.10.0', NOW - 60 * DAY);
    await repo.upsertInstall('hash-a', 'android', '0.10.0', NOW - DAY);
    await repo.putMonth('hash-a', month('2026-12', 4), NOW);
    await repo.putMonth('hash-a', month('2026-10', 2), NOW);
    await repo.putMonth('hash-a', month('2026-06', 9), NOW);
    await repo.putMonth('hash-b', month('2026-12', 6), NOW);
    await repo.addErrors('hash-a', '2026-12-10', '0.10.0', { play: 2 });
    await repo.addErrors('hash-b', '2026-11-01', '0.9.7', { save: 8 });

    const result = await buildAdminStats(repo, '2026-12', NOW);

    expect(result.totals).toEqual({
      installs: 3,
      active7d: 1,
      active30d: 2,
      minutes: 30,
      plays: 10,
      byVersion: [
        { version: '0.10.0', installs: 2 },
        { version: '0.9.7', installs: 1 },
      ],
      byPlatform: [
        { platform: 'android', installs: 2 },
        { platform: 'web', installs: 1 },
      ],
    });
    expect(result.topTracks).toEqual([{ title: 'Song', artist: 'Band', plays: 10, listeners: 2 }]);
    expect(result.topArtists).toEqual([{ artist: 'Band', plays: 10, listeners: 2 }]);
    expect(result.users.map((u) => [u.label, u.minutes, u.plays])).toEqual([
      [1, 12, 4],
      [2, 18, 6],
      [3, 0, 0],
    ]);
    expect(result.users[0]!.history).toEqual([
      { month: '2026-07', minutes: 0 },
      { month: '2026-08', minutes: 0 },
      { month: '2026-09', minutes: 0 },
      { month: '2026-10', minutes: 6 },
      { month: '2026-11', minutes: 0 },
      { month: '2026-12', minutes: 12 },
    ]);
    expect(result.errors).toEqual([{ kind: 'play', appVersion: '0.10.0', count: 2 }]);
  });

  it('keeps only the top 20 of the month', async () => {
    const { repo } = setup();
    for (let i = 0; i < 25; i++) {
      await repo.upsertInstall(`h${i}`, 'web', '0.10.0', NOW);
      await repo.putMonth(`h${i}`, month('2026-12', 1, `Song ${i}`, `Band ${i}`), NOW);
    }
    const result = await buildAdminStats(repo, '2026-12', NOW);
    expect(result.topTracks).toHaveLength(20);
    expect(result.topArtists).toHaveLength(20);
  });

  it('does not mix two installs that had the same label', async () => {
    const { repo } = setup();
    await repo.upsertInstall('first', 'web', '0.10.0', NOW);
    await repo.upsertInstall('erased', 'web', '0.10.0', NOW);
    await repo.putMonth('erased', month('2026-12', 50, 'Old', 'Old'), NOW);
    await repo.erase('erased');
    // A report racing with the erase can leave a month without its install row.
    await repo.putMonth('erased', month('2026-11', 70, 'Old', 'Old'), NOW);
    await repo.putMonth('erased', month('2026-12', 70, 'Old', 'Old'), NOW);
    await repo.upsertInstall('reuser', 'android', '0.10.0', NOW);
    await repo.putMonth('reuser', month('2026-12', 1, 'New', 'New'), NOW);

    const result = await buildAdminStats(repo, '2026-12', NOW);

    const user = result.users.find((u) => u.label === 2)!;
    expect(user).toMatchObject({ platform: 'android', minutes: 3, plays: 1 });
    expect(user.history.map((h) => h.minutes)).toEqual([0, 0, 0, 0, 0, 3]);
    expect(result.totals).toMatchObject({ installs: 2, minutes: 3, plays: 1 });
    expect(JSON.stringify(result)).not.toContain('Old');
  });

  it('serves AdminStats over HTTP without any install hash', async () => {
    const { repo, stats } = setup();
    await repo.upsertInstall('secret-hash', 'web', '0.10.0', Date.now());
    await repo.putMonth('secret-hash', month('2026-12', 2), Date.now());
    const res = await stats(ADMIN_KEY, '?month=2026-12');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = (await res.json()) as AdminStats;
    expect(body.users).toMatchObject([{ label: 1, minutes: 6 }]);
    expect(JSON.stringify(body)).not.toMatch(/secret-hash|hash/i);
  });
});

describe('admin page', () => {
  it.each([
    ['/admin', 'text/html'],
    ['/admin/app.js', 'text/javascript'],
    ['/admin/app.css', 'text/css'],
  ])('%s is served with the security headers', async (path, type) => {
    const res = await setup().request(path);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain(type);
    expect(res.headers.get('Content-Security-Policy')).toBe(
      "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('never uses innerHTML', async () => {
    const res = await setup().request('/admin/app.js');
    expect(await res.text()).not.toContain('innerHTML');
  });
});

describe('admin CORS', () => {
  it('does not allow Authorization in a cross-origin preflight', async () => {
    const res = await setup().request('/hub/v1/admin/stats', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://evil.example',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'Authorization',
      },
    });
    const allowed = res.headers.get('Access-Control-Allow-Headers') ?? '';
    expect(allowed.toLowerCase()).not.toContain('authorization');
    expect(allowed).not.toContain('*');
  });
});
