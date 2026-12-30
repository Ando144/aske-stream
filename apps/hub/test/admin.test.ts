import { describe, expect, it, vi } from 'vitest';
import type { MonthStats } from '@aske/shared/groups';
import type { AdminStats } from '@aske/shared/telemetry';
import type { TelemetryHabits, TelemetryProfile } from '@aske/shared/telemetryExtra';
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

function habits(
  key: string,
  minutes: number,
  overrides: Partial<TelemetryHabits> = {},
): TelemetryHabits {
  const hours = Array<number>(24).fill(0);
  const weekdays = Array<number>(7).fill(0);
  hours[20] = minutes;
  weekdays[2] = minutes;
  return {
    month: key,
    hours,
    weekdays,
    sessions: 2,
    sessionMinutes: minutes,
    longestSessionMinutes: minutes,
    offlineMinutes: 0,
    features: {},
    ...overrides,
  };
}

function profile(
  tracks: number,
  overrides: Partial<TelemetryProfile> = {},
  device: Partial<TelemetryProfile['device']> = {},
): TelemetryProfile {
  return {
    tracks,
    playlists: 2,
    homes: ['device'],
    language: 'es',
    groups: 0,
    device: {
      os: 'android',
      osVersion: '14',
      model: 'Pixel 7',
      browser: 'webview',
      browserVersion: '130',
      ...device,
    },
    ...overrides,
  };
}

describe('admin stats', () => {
  it('compares the month with the previous one', async () => {
    const { repo } = setup();
    await repo.upsertInstall('a', 'android', '0.10.0', Date.UTC(2026, 10, 3));
    await repo.upsertInstall('b', 'web', '0.9.7', Date.UTC(2026, 11, 2));
    await repo.upsertInstall('c', 'android', '0.10.0', Date.UTC(2026, 11, 5));
    await repo.upsertInstall('a', 'android', '0.10.0', NOW - DAY);
    await repo.putMonth('a', month('2026-12', 4), NOW);
    await repo.putMonth('a', month('2026-11', 2), NOW);
    await repo.putMonth('b', month('2026-12', 6), NOW);
    await repo.putHabits('c', habits('2026-12', 0), NOW);

    const result = await buildAdminStats(repo, '2026-12', NOW);

    expect(result).toMatchObject({ month: '2026-12', previousMonth: '2026-11', generatedAt: NOW });
    expect(result.overview).toEqual({
      installs: 3,
      extended: 0,
      active7d: 1,
      active30d: 3,
      activeMonth: { current: 3, previous: 1 },
      newInstalls: { current: 2, previous: 1 },
      minutes: { current: 30, previous: 6 },
      plays: { current: 10, previous: 2 },
      avgMinutesPerActive: { current: 10, previous: 6 },
      errors30d: { current: 0, previous: 0 },
    });
    expect(result.timeline).toHaveLength(6);
    expect(result.timeline[0]).toEqual({
      month: '2026-07',
      activeUsers: 0,
      newInstalls: 0,
      minutes: 0,
      plays: 0,
    });
    expect(result.timeline.slice(4)).toEqual([
      { month: '2026-11', activeUsers: 1, newInstalls: 1, minutes: 6, plays: 2 },
      { month: '2026-12', activeUsers: 3, newInstalls: 2, minutes: 30, plays: 10 },
    ]);
    expect(result.users[0]).toMatchObject({
      label: 1,
      minutes: { current: 12, previous: 6 },
      plays: { current: 4, previous: 2 },
    });
    expect(result.users[0]!.history.slice(3)).toEqual([
      { month: '2026-10', minutes: 0, plays: 0 },
      { month: '2026-11', minutes: 6, plays: 2 },
      { month: '2026-12', minutes: 12, plays: 4 },
    ]);
  });

  it('counts versions and platforms, most installs first and then by name', async () => {
    const { repo } = setup();
    await repo.upsertInstall('a', 'web', '0.10.0', NOW);
    await repo.upsertInstall('b', 'android', '0.9.7', NOW);
    await repo.upsertInstall('c', 'android', '0.10.0', NOW);
    await repo.upsertInstall('d', 'web', '0.10.0', NOW);
    const result = await buildAdminStats(repo, '2026-12', NOW);
    expect(result.byVersion).toEqual([
      { name: '0.10.0', installs: 3 },
      { name: '0.9.7', installs: 1 },
    ]);
    expect(result.byPlatform).toEqual([
      { name: 'android', installs: 2 },
      { name: 'web', installs: 2 },
    ]);
  });

  it('keeps only the top 20 of the month', async () => {
    const { repo } = setup();
    for (let i = 0; i < 25; i++) {
      await repo.upsertInstall(`h${i}`, 'web', '0.10.0', NOW);
      await repo.putMonth(`h${i}`, month('2026-12', 1, `Song ${i}`, `Band ${i}`), NOW);
    }
    const result = await buildAdminStats(repo, '2026-12', NOW);
    expect(result.music.topTracks).toHaveLength(20);
    expect(result.music.topArtists).toHaveLength(20);
  });

  it('does not mix an erased install with a new one and drops orphan rows', async () => {
    const { repo } = setup();
    await repo.upsertInstall('first', 'web', '0.10.0', NOW);
    await repo.upsertInstall('erased', 'web', '0.10.0', NOW);
    await repo.erase('erased');
    // A report racing with the erase can leave rows without their install row.
    await repo.putMonth('erased', month('2026-11', 70, 'Old', 'Old'), NOW);
    await repo.putMonth('erased', month('2026-12', 70, 'Old', 'Old'), NOW);
    await repo.putProfile('erased', profile(999, {}, { model: 'Old' }), NOW);
    await repo.putHabits('erased', habits('2026-12', 500, { features: { radio: 9 } }), NOW);
    await repo.addErrors('erased', '2026-12-10', 'Old', { play: 7 });
    await repo.addErrorDetails('erased', '2026-12-10', 'Old', [
      { area: 'play', cause: 'network', count: 7 },
    ]);
    await repo.upsertInstall('newcomer', 'android', '0.10.0', NOW);
    await repo.putMonth('newcomer', month('2026-12', 1, 'New', 'New'), NOW);

    const result = await buildAdminStats(repo, '2026-12', NOW);

    const user = result.users.find((u) => u.platform === 'android')!;
    expect(user).toMatchObject({ label: 3, minutes: { current: 3, previous: 0 } });
    expect(result.overview).toMatchObject({
      installs: 2,
      extended: 0,
      activeMonth: { current: 1, previous: 0 },
      minutes: { current: 3, previous: 0 },
      errors30d: { current: 0, previous: 0 },
    });
    expect(result.music.habits.reporting).toBe(0);
    expect(result.library.reporting).toBe(0);
    expect(result.errors.byVersion).toEqual([]);
    expect(result.errors.byCause).toEqual([]);
    expect(JSON.stringify(result)).not.toContain('Old');
  });

  it('serves AdminStats over HTTP without any install hash', async () => {
    const { repo, stats } = setup();
    await repo.upsertInstall('secret-hash', 'web', '0.10.0', Date.now());
    await repo.putMonth('secret-hash', month('2026-12', 2), Date.now());
    await repo.putProfile('secret-hash', profile(5), Date.now());
    const res = await stats(ADMIN_KEY, '?month=2026-12');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = (await res.json()) as AdminStats;
    expect(body.users).toMatchObject([{ label: 1, minutes: { current: 6, previous: 0 } }]);
    expect(JSON.stringify(body)).not.toMatch(/secret-hash|hash/i);
  });
});

describe('admin stats with extended data', () => {
  it('gives profile: null to an install without one and leaves it out of library and devices', async () => {
    const { repo } = setup();
    await repo.upsertInstall('a', 'android', '0.10.0', NOW);
    await repo.upsertInstall('b', 'web', '0.10.0', NOW);
    await repo.putProfile('a', profile(100), NOW);

    const result = await buildAdminStats(repo, '2026-12', NOW);

    expect(result.users.map((u) => u.profile)).toEqual([profile(100), null]);
    expect(result.overview.extended).toBe(1);
    expect(result.library.reporting).toBe(1);
    expect(result.library.tracks).toEqual({ avg: 100, median: 100, max: 100 });
    expect(result.devices.os).toEqual([{ name: 'android', installs: 1 }]);
  });

  it('summarises libraries with average, median of the two central values and buckets', async () => {
    const { repo } = setup();
    const tracks = [10, 20, 40, 130];
    const groups = [0, 1, 3, 5];
    for (const [i, count] of tracks.entries()) {
      await repo.upsertInstall(`h${i}`, 'web', '0.10.0', NOW);
      const homes: TelemetryProfile['homes'] = i === 0 ? ['drive', 'device'] : ['device'];
      await repo.putProfile(`h${i}`, profile(count, { homes, groups: groups[i]! }), NOW);
    }
    const { library } = await buildAdminStats(repo, '2026-12', NOW);
    expect(library.tracks).toEqual({ avg: 50, median: 30, max: 130 });
    expect(library.playlists).toEqual({ avg: 2, median: 2, max: 2 });
    expect(library.homes).toEqual([
      { name: 'device', installs: 4 },
      { name: 'drive', installs: 1 },
    ]);
    expect(library.languages).toEqual([{ name: 'es', installs: 4 }]);
    expect(library.groups).toEqual([
      { name: '0', installs: 1 },
      { name: '1', installs: 1 },
      { name: '2-3', installs: 1 },
      { name: '4+', installs: 1 },
    ]);
  });

  it('counts devices, with Android versions only from Android and the top 15 models', async () => {
    const { repo } = setup();
    for (let i = 0; i < 17; i++) {
      await repo.upsertInstall(`h${i}`, 'android', '0.10.0', NOW);
      await repo.putProfile(`h${i}`, profile(1, {}, { model: `Model ${i + 10}` }), NOW);
    }
    await repo.upsertInstall('pc', 'web', '0.10.0', NOW);
    await repo.putProfile(
      'pc',
      profile(1, {}, { os: 'windows', osVersion: '10', model: '', browser: 'firefox' }),
      NOW,
    );
    const { devices } = await buildAdminStats(repo, '2026-12', NOW);
    expect(devices.androidVersions).toEqual([{ name: '14', installs: 17 }]);
    expect(devices.models).toHaveLength(15);
    expect(devices.models[0]).toEqual({ name: 'Model 10', installs: 1 });
    expect(devices.browsers).toEqual([
      { name: 'webview', installs: 17 },
      { name: 'firefox', installs: 1 },
    ]);
  });

  it('aggregates the habits of the chosen month', async () => {
    const { repo } = setup();
    await repo.upsertInstall('a', 'web', '0.10.0', NOW);
    await repo.upsertInstall('b', 'web', '0.10.0', NOW);
    await repo.putHabits('a', habits('2026-12', 90, { sessions: 3, offlineMinutes: 30 }), NOW);
    await repo.putHabits('b', habits('2026-12', 30, { sessions: 1 }), NOW);
    await repo.putHabits('b', habits('2026-11', 999), NOW);

    const result = await buildAdminStats(repo, '2026-12', NOW);

    const { hours, weekdays, ...rest } = result.music.habits;
    expect(hours[20]).toBe(120);
    expect(weekdays).toEqual([0, 0, 120, 0, 0, 0, 0]);
    expect(rest).toEqual({
      reporting: 2,
      sessions: 4,
      avgSessionMinutes: 30,
      longestSessionMinutes: 90,
      offlineShare: 0.25,
    });
    expect(result.users[1]!.habits).toEqual(habits('2026-12', 30, { sessions: 1 }));
  });

  it('answers zeros when nobody reported habits', async () => {
    const { repo } = setup();
    const result = await buildAdminStats(repo, '2026-12', NOW);
    expect(result.music.habits).toEqual({
      reporting: 0,
      hours: Array(24).fill(0),
      weekdays: Array(7).fill(0),
      sessions: 0,
      avgSessionMinutes: 0,
      longestSessionMinutes: 0,
      offlineShare: 0,
    });
    expect(result.library.tracks).toEqual({ avg: 0, median: 0, max: 0 });
  });

  it('lists every feature, even with no uses', async () => {
    const { repo } = setup();
    await repo.upsertInstall('a', 'web', '0.10.0', NOW);
    await repo.upsertInstall('b', 'web', '0.10.0', NOW);
    await repo.putHabits('a', habits('2026-12', 1, { features: { radio: 5 } }), NOW);
    await repo.putHabits('b', habits('2026-12', 1, { features: { radio: 2, study: 1 } }), NOW);
    await repo.putHabits('b', habits('2026-11', 1, { features: { podcast: 4 } }), NOW);
    const result = await buildAdminStats(repo, '2026-12', NOW);
    const feature = (name: string, current: number, previous: number, users: number) => ({
      feature: name,
      uses: { current, previous },
      users,
    });
    expect(result.features).toEqual([
      feature('radio', 7, 0, 2),
      feature('podcast', 0, 4, 0),
      feature('jam_host', 0, 0, 0),
      feature('jam_join', 0, 0, 0),
      feature('study', 1, 0, 1),
      feature('youtube_download', 0, 0, 0),
      feature('similar', 0, 0, 0),
      feature('similar_saved', 0, 0, 0),
      feature('mix', 0, 0, 0),
      feature('share', 0, 0, 0),
      feature('widget', 0, 0, 0),
      feature('android_auto', 0, 0, 0),
    ]);
  });
});

describe('admin error stats', () => {
  it('splits the last 30 days from the 30 before and fills the days with zeros', async () => {
    const { repo } = setup();
    await repo.upsertInstall('a', 'web', '0.10.0', NOW);
    await repo.upsertInstall('b', 'web', '0.9.7', NOW);
    await repo.addErrors('a', '2026-12-16', '0.10.0', { play: 2, save: 1 });
    await repo.addErrors('b', '2026-11-17', '0.9.7', { play: 3, download: 4 });
    await repo.addErrors('b', '2026-11-16', '0.9.7', { save: 8 });
    await repo.addErrors('b', '2026-10-18', '0.9.7', { save: 1 });
    await repo.addErrors('b', '2026-10-17', '0.9.7', { save: 100 });

    const result = await buildAdminStats(repo, '2026-12', NOW);

    expect(result.overview.errors30d).toEqual({ current: 10, previous: 9 });
    expect(result.errors.byDay).toHaveLength(30);
    expect(result.errors.byDay[0]).toEqual({ day: '2026-11-17', play: 3, download: 4, save: 0 });
    expect(result.errors.byDay[1]).toEqual({ day: '2026-11-18', play: 0, download: 0, save: 0 });
    expect(result.errors.byDay[29]).toEqual({ day: '2026-12-16', play: 2, download: 0, save: 1 });
    expect(result.errors.byVersion).toEqual([
      { kind: 'download', appVersion: '0.9.7', count: 4 },
      { kind: 'play', appVersion: '0.9.7', count: 3 },
      { kind: 'play', appVersion: '0.10.0', count: 2 },
      { kind: 'save', appVersion: '0.10.0', count: 1 },
    ]);
    expect(result.users.map((u) => u.errors30d)).toEqual([
      { play: 2, save: 1 },
      { play: 3, download: 4 },
    ]);
  });

  it('adds up the causes of the last 30 days', async () => {
    const { repo } = setup();
    await repo.upsertInstall('a', 'web', '0.10.0', NOW);
    await repo.upsertInstall('b', 'web', '0.10.0', NOW);
    const network = { area: 'play', cause: 'network' } as const;
    await repo.addErrorDetails('a', '2026-12-10', '0.10.0', [{ ...network, count: 2 }]);
    await repo.addErrorDetails('b', '2026-12-11', '0.10.0', [
      { ...network, count: 3 },
      { area: 'save', cause: 'storage_full', count: 1 },
    ]);
    await repo.addErrorDetails('b', '2026-11-01', '0.10.0', [{ ...network, count: 50 }]);
    const result = await buildAdminStats(repo, '2026-12', NOW);
    expect(result.errors.byCause).toEqual([
      { area: 'play', cause: 'network', count: 5 },
      { area: 'save', cause: 'storage_full', count: 1 },
    ]);
  });
});

describe('admin page', () => {
  it.each([
    ['/admin', 'text/html'],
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

  it('never uses innerHTML in its own scripts', async () => {
    const { request } = setup();
    const html = await (await request('/admin')).text();
    const scripts = [...html.matchAll(/src="(\/admin\/[^"]+\.js)"/g)]
      .map((match) => match[1]!)
      .filter((path) => path !== '/admin/chart.js');
    expect(scripts.length).toBeGreaterThan(0);
    for (const path of scripts) {
      const res = await request(path);
      expect(res.status).toBe(200);
      expect(await res.text()).not.toContain('innerHTML');
    }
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
