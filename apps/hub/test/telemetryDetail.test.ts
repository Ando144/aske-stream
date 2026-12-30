import { describe, expect, it } from 'vitest';
import type { TelemetryDay } from '@aske/shared/telemetryDetail';
import type { TelemetryExtra } from '@aske/shared/telemetryExtra';
import { buildAdminStats } from '../src/admin/stats';
import { cleanup } from '../src/cleanup';
import { D1TelemetryRepo } from '../src/telemetry/repo';
import { createTestD1 } from './sqliteD1';

const NOW = Date.UTC(2026, 11, 16, 12);
const day = (key: string, minutes: number): TelemetryDay => ({
  day: key,
  minutes,
  plays: minutes,
  skipped: 1,
  offlineMinutes: 0,
});
const extra = (days: TelemetryDay[], download = 0, setup = true): TelemetryExtra => ({
  profile: {
    tracks: 10,
    playlists: 0,
    homes: ['device'],
    language: 'es',
    groups: 0,
    device: { os: 'android', osVersion: '14', model: '', browser: 'webview', browserVersion: '' },
    ...(setup && {
      setup: {
        songs: { device: 8, drive: 2, cloudflare: 0 },
        offlineSongs: 1,
        crossfadeSeconds: 4,
        mixes: true,
        learning: false,
      },
    }),
  },
  habits: [],
  errors: [],
  ...(setup && { detail: { days, successes: { download } } }),
});

function setup() {
  const db = createTestD1();
  const d1 = db as unknown as D1Database;
  const repo = new D1TelemetryRepo(d1);
  const put = async (hash: string, data: TelemetryExtra, today = '2026-12-16') => {
    await repo.upsertInstall(hash, 'android', '0.26.0', NOW);
    await repo.putExtra(hash, today, '0.26.0', data, NOW);
  };
  return { db, d1, repo, put };
}

describe('telemetry day by day', () => {
  it('replaces a day sent again and adds up the successes', async () => {
    const { put, repo } = setup();
    await put('a', extra([day('2026-12-16', 5)], 2));
    await put('a', extra([day('2026-12-16', 9)], 3));
    expect(await repo.daysSince('2026-12-01')).toEqual([{ hash: 'a', ...day('2026-12-16', 9) }]);
    expect(await repo.successesSince('2026-12-01')).toMatchObject([{ kind: 'download', count: 5 }]);
  });

  it('fills the 90 days of each user, and marks who did not accept', async () => {
    const { put, repo } = setup();
    await put('a', extra([day('2026-12-14', 20), day('2026-12-16', 5)]));
    await put('b', extra([], 0, false));
    const stats = await buildAdminStats(repo, '2026-12', NOW);
    const [a, b] = stats.users;
    expect(a!.days).toHaveLength(90);
    expect(a!.days!.slice(-3).map((d) => d.minutes)).toEqual([20, 0, 5]);
    expect(b!.days).toBeNull();
    expect(stats.daily.at(-1)).toEqual({ day: '2026-12-16', minutes: 5, listeners: 1 });
    expect(stats.firstSteps).toEqual({
      reporting: 1,
      songs: 1,
      playlists: 0,
      listened: 1,
      cameBack: 1,
    });
    expect(stats.setup).toMatchObject({ reporting: 1, songs: { device: 8, drive: 2 }, mixes: 1 });
  });

  it('compares successes only with failures of the same people and time', async () => {
    const { put, repo } = setup();
    await put('a', extra([day('2026-12-15', 5)], 9));
    await put('b', extra([], 0, false));
    await repo.addErrors('a', '2026-12-10', '0.26.0', { download: 50 });
    await repo.addErrors('a', '2026-12-16', '0.26.0', { download: 1, play: 4 });
    await repo.addErrors('b', '2026-12-16', '0.26.0', { download: 70 });
    const { success } = await buildAdminStats(repo, '2026-12', NOW);
    expect(success).toEqual([{ kind: 'download', appVersion: '0.26.0', ok: 9, failed: 1 }]);
  });

  it('is deleted after 90 days and when the person withdraws', async () => {
    const { d1, db, put, repo } = setup();
    await put('a', extra([day('2026-09-16', 5), day('2026-09-17', 5)], 1), '2026-09-16');
    await cleanup({ DB: d1 }, NOW);
    expect(db.rows('SELECT day FROM telemetry_days')).toEqual([{ day: '2026-09-17' }]);
    expect(db.rows('SELECT day FROM telemetry_successes')).toEqual([]);
    await put('a', extra([], 1));
    await repo.erase('a');
    expect(db.rows('SELECT day FROM telemetry_days')).toEqual([]);
    expect(db.rows('SELECT day FROM telemetry_successes')).toEqual([]);
  });
});
