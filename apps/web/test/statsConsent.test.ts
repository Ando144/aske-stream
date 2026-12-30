import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayRecord } from '../src/stats/recap';
import { memoryStatsRepo, type StatsRepo } from '../src/stats/repo';

const h = vi.hoisted(() => ({
  prefs: new Map<string, unknown>(),
  uploadStats: vi.fn(async () => undefined),
}));

vi.mock('../src/lib/storage', () => ({
  loadValue: (key: string, fallback: unknown) => h.prefs.get(key) ?? fallback,
  savePref: (key: string, value: unknown) => h.prefs.set(key, value),
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/i18n', () => ({ t: (key: string) => key }));
vi.mock('../src/hub/groupsClient', () => ({
  uploadStats: h.uploadStats,
  deleteMyStats: async () => undefined,
  deleteMyGroupData: async () => undefined,
}));
vi.mock('../src/groups/deviceKey', () => ({ resetDeviceKey: () => 'key' }));

const record: PlayRecord = {
  id: 'r1',
  trackId: 'a',
  title: 'Song',
  artist: 'Band',
  album: '',
  startedAt: Date.now(),
  listenedSec: 120,
  durationSec: 180,
  skipped: false,
};

let repo: StatsRepo;

/** Fresh modules, as after reopening the app: the consent is read again. */
async function boot() {
  vi.resetModules();
  const stats = await import('../src/stores/stats');
  const { useGroups } = await import('../src/stores/groups');
  const { syncGroupStats } = await import('../src/groups/sync');
  const study = await import('../src/study/repo');
  stats.setStatsRepo(repo);
  study.setStudyRepo(study.memoryStudyRepo());
  return { ...stats, useGroups, syncGroupStats };
}

const stored = () => repo.listBetween(0, Infinity);
const group = { id: 'g1', name: 'Friends', members: 2, isOwner: true, photoAt: null };

beforeEach(async () => {
  h.prefs.clear();
  h.uploadStats.mockClear();
  repo = memoryStatsRepo();
  await repo.put(record);
});

describe('consent migration', () => {
  it('an old "on" becomes legacy: records, shows the Recap, sends nothing', async () => {
    h.prefs.set('stats-consent', 'on');
    const app = await boot();
    const { consent } = app.useStats.getState();
    expect(consent).toBe('legacy');
    expect(app.isRecording()).toBe(true);
    expect(app.recapVisible(consent)).toBe(true);
    expect(app.maySendTelemetry(consent)).toBe(false);
  });

  it.each([
    ['off', 'off'],
    [undefined, 'unset'],
    ['garbage', 'unset'],
  ])('old value %s becomes %s', async (old, expected) => {
    if (old) h.prefs.set('stats-consent', old);
    expect((await boot()).useStats.getState().consent).toBe(expected);
  });

  it('derives only once', async () => {
    await boot();
    expect(h.prefs.get('stats-consent-v2')).toBe('unset');
    h.prefs.set('stats-consent', 'on');
    expect((await boot()).useStats.getState().consent).toBe('unset');
  });

  it('only "on" may send and only on/legacy show the Recap', async () => {
    const app = await boot();
    expect(app.maySendTelemetry('on')).toBe(true);
    expect(app.maySendTelemetry('unset')).toBe(false);
    expect(app.maySendTelemetry('off')).toBe(false);
    expect(app.recapVisible('unset')).toBe(false);
    expect(app.recapVisible('off')).toBe(false);
  });
});

describe('extended consent', () => {
  it('someone who accepted before the extended data is asked, and it is saved', async () => {
    h.prefs.set('stats-consent-v2', 'on');
    const app = await boot();
    expect(app.useStats.getState().extra).toBe('ask');
    expect(h.prefs.get('stats-extra-consent')).toBe('ask');
  });

  it.each(['unset', 'legacy', 'off'])('consent %s without the pref loads off', async (c) => {
    h.prefs.set('stats-consent-v2', c);
    expect((await boot()).useStats.getState().extra).toBe('off');
    expect(h.prefs.get('stats-extra-consent')).toBe('off');
  });

  it.each(['ask', 'on', 'off'])('a saved %s is kept', async (e) => {
    h.prefs.set('stats-consent-v2', 'on');
    h.prefs.set('stats-extra-consent', e);
    expect((await boot()).useStats.getState().extra).toBe(e);
  });

  it('an invalid pref is derived again', async () => {
    h.prefs.set('stats-consent-v2', 'on');
    h.prefs.set('stats-extra-consent', 'garbage');
    expect((await boot()).useStats.getState().extra).toBe('ask');
  });

  it('only on + on may send the extended data', async () => {
    const app = await boot();
    expect(app.maySendExtra('on', 'on')).toBe(true);
    expect(app.maySendExtra('on', 'ask')).toBe(false);
    expect(app.maySendExtra('on', 'off')).toBe(false);
    expect(app.maySendExtra('off', 'on')).toBe(false);
    expect(app.maySendExtra('legacy', 'on')).toBe(false);
  });
});

describe('updated policy', () => {
  it.each(['ask', 'on', 'off'])(
    'asks someone already in, whatever they said before (%s)',
    async (e) => {
      h.prefs.set('stats-consent-v2', 'on');
      h.prefs.set('stats-extra-consent', e);
      const app = await boot();
      expect(app.useStats.getState()).toMatchObject({ extra: e, detail: 'ask' });
      expect(app.detailAllowed()).toBe(false);
    },
  );

  it('accepting it allows everything, also after a restart', async () => {
    h.prefs.set('stats-consent-v2', 'on');
    (await boot()).useStats.getState().acceptUpdate();
    const app = await boot();
    expect(app.useStats.getState()).toMatchObject({ extra: 'on', detail: 'on' });
    expect(app.detailAllowed()).toBe(true);
  });

  it('turning the statistics off withdraws it', async () => {
    const app = await boot();
    await app.useStats.getState().setEnabled(true);
    expect(app.detailAllowed()).toBe(true);
    await app.useStats.getState().setEnabled(false);
    expect(app.useStats.getState().detail).toBe('off');
    app.useStats.getState().acceptUpdate();
    expect(app.detailAllowed()).toBe(false);
  });
});

describe('setEnabled', () => {
  it('true turns it on and keeps the history', async () => {
    const app = await boot();
    expect(await app.useStats.getState().setEnabled(true)).toBe(true);
    expect(app.useStats.getState().consent).toBe('on');
    expect(h.prefs.get('stats-consent-v2')).toBe('on');
    expect(await stored()).toHaveLength(1);
  });

  it('false turns it off and deletes the history', async () => {
    const app = await boot();
    await app.useStats.getState().setEnabled(true);
    expect(await app.useStats.getState().setEnabled(false)).toBe(true);
    expect(app.useStats.getState().consent).toBe('off');
    expect(app.isRecording()).toBe(false);
    expect(await stored()).toHaveLength(0);
  });

  it('false keeps the history while sharing with groups is on', async () => {
    const app = await boot();
    app.useGroups.setState({ consent: 'on' });
    await app.useStats.getState().setEnabled(true);
    expect(await app.useStats.getState().setEnabled(false)).toBe(true);
    expect(app.isRecording()).toBe(true);
    expect(await stored()).toHaveLength(1);
  });

  it('a legacy "no" stops recording but keeps the history for a later "yes"', async () => {
    h.prefs.set('stats-consent', 'on');
    const app = await boot();
    const clear = vi.spyOn(repo, 'clear');
    await app.useStats.getState().setEnabled(false, { keepHistory: true });
    expect(app.useStats.getState().consent).toBe('off');
    expect(app.isRecording()).toBe(false);
    expect(clear).not.toHaveBeenCalled();
    expect(await stored()).toHaveLength(1);

    await app.useStats.getState().setEnabled(true);
    expect(app.useStats.getState().consent).toBe('on');
    const year = new Date(record.startedAt).getFullYear();
    expect((await app.useStats.getState().loadRecap({ kind: 'year', year })).plays).toBe(1);
  });
});

describe('sharing with groups', () => {
  it('turning it on does not change the stats consent', async () => {
    const app = await boot();
    await app.useGroups.getState().setSharing(true);
    expect(app.useStats.getState().consent).toBe('unset');
    expect(app.isRecording()).toBe(true);
  });

  it('uploads with groups on even if the stats are off', async () => {
    h.prefs.set('stats-consent', 'off');
    const app = await boot();
    app.useGroups.setState({ consent: 'on', groups: [group] });
    await app.syncGroupStats();
    expect(h.uploadStats).toHaveBeenCalledTimes(1);
  });

  it('turning off the last permission deletes the history', async () => {
    h.prefs.set('stats-consent', 'off');
    const app = await boot();
    app.useGroups.setState({ consent: 'on' });
    await app.useGroups.getState().setSharing(false);
    expect(await stored()).toHaveLength(0);
  });

  it('wiping all group data also deletes the history if it was the last permission', async () => {
    const app = await boot();
    app.useGroups.setState({ consent: 'on' });
    await app.useGroups.getState().wipeAll();
    expect(await stored()).toHaveLength(0);
  });

  it.each(['on', 'legacy'] as const)(
    'turning it off keeps the history with stats %s',
    async (c) => {
      h.prefs.set('stats-consent-v2', c);
      const app = await boot();
      app.useGroups.setState({ consent: 'on' });
      await app.useGroups.getState().setSharing(false);
      expect(await stored()).toHaveLength(1);
    },
  );

  it('wiping group data that was never shared leaves the history alone', async () => {
    const app = await boot();
    await app.useGroups.getState().wipeAll();
    expect(await stored()).toHaveLength(1);
  });

  it('a history kept by a legacy "no" survives turning sharing off, even after a restart', async () => {
    h.prefs.set('stats-consent', 'on');
    h.prefs.set('groups-consent', 'on');
    const first = await boot();
    await first.useStats.getState().setEnabled(false, { keepHistory: true });
    const app = await boot();
    await app.useGroups.getState().setSharing(false);
    expect(await stored()).toHaveLength(1);
  });
});
