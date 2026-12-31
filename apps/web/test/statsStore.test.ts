import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayRecord } from '../src/stats/recap';
import { memoryStatsRepo, type StatsRepo } from '../src/stats/repo';
import { memoryStudyRepo, setStudyRepo } from '../src/study/repo';
import { setStatsRepo, useStats } from '../src/stores/stats';

const h = vi.hoisted(() => ({ prefs: new Map<string, unknown>() }));

vi.mock('../src/lib/storage', () => ({
  loadValue: (key: string, fallback: unknown) => h.prefs.get(key) ?? fallback,
  savePref: (key: string, value: unknown) => h.prefs.set(key, value),
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/i18n', () => ({ t: (key: string) => key }));

const record: PlayRecord = {
  id: 'r1',
  trackId: 'a',
  title: 'Song',
  artist: 'Band',
  album: '',
  startedAt: Date.now(),
  listenedSec: 60,
  durationSec: 180,
  skipped: false,
};

let repo: StatsRepo;

beforeEach(async () => {
  h.prefs.clear();
  repo = memoryStatsRepo();
  setStatsRepo(repo);
  setStudyRepo(memoryStudyRepo());
  useStats.setState({ consent: 'unset', extra: 'off' });
  await repo.put(record);
});

describe('stats store', () => {
  it('persists the consent when enabling', async () => {
    expect(await useStats.getState().setEnabled(true)).toBe(true);
    expect(useStats.getState().consent).toBe('on');
    expect(h.prefs.get('stats-consent-v2')).toBe('on');
    expect(await repo.listBetween(0, Infinity)).toHaveLength(1);
  });

  it('disabling persists off and empties the repo', async () => {
    await useStats.getState().setEnabled(true);
    expect(await useStats.getState().setEnabled(false)).toBe(true);
    expect(useStats.getState().consent).toBe('off');
    expect(h.prefs.get('stats-consent-v2')).toBe('off');
    expect(await repo.listBetween(0, Infinity)).toHaveLength(0);
  });

  it('enabling grants the extended permission and disabling withdraws it', async () => {
    await useStats.getState().setEnabled(true);
    expect(useStats.getState().extra).toBe('on');
    expect(h.prefs.get('stats-extra-consent')).toBe('on');
    await useStats.getState().setEnabled(false);
    expect(useStats.getState().extra).toBe('off');
    expect(h.prefs.get('stats-extra-consent')).toBe('off');
  });

  it.each([true, false])('setExtra(%s) answers while statistics are on', (on) => {
    useStats.setState({ consent: 'on', extra: 'ask' });
    useStats.getState().setExtra(on);
    expect(useStats.getState()).toMatchObject({ consent: 'on', extra: on ? 'on' : 'off' });
    expect(h.prefs.get('stats-extra-consent')).toBe(on ? 'on' : 'off');
  });

  it.each(['unset', 'legacy', 'off'] as const)('setExtra does nothing with consent %s', (c) => {
    useStats.setState({ consent: c, extra: 'off' });
    useStats.getState().setExtra(true);
    expect(useStats.getState().extra).toBe('off');
    expect(h.prefs.has('stats-extra-consent')).toBe(false);
  });

  it('clearHistory keeps the consent', async () => {
    await useStats.getState().setEnabled(true);
    expect(await useStats.getState().clearHistory()).toBe(true);
    expect(useStats.getState().consent).toBe('on');
    expect(await repo.listBetween(0, Infinity)).toHaveLength(0);
  });

  it('clearHistory also empties the study repo', async () => {
    const study = memoryStudyRepo();
    setStudyRepo(study);
    await study.put({
      id: 's1',
      startedAt: 1,
      endedAt: 2,
      plannedMin: 25,
      studiedMin: 25,
      completed: true,
    });
    expect(await useStats.getState().clearHistory()).toBe(true);
    expect(await study.listBetween(0, Infinity)).toHaveLength(0);
  });

  it('returns false on failure and still turns off', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    setStatsRepo({ ...repo, clear: () => Promise.reject(new Error('boom')) });
    await useStats.getState().setEnabled(true);
    expect(await useStats.getState().setEnabled(false)).toBe(false);
    expect(useStats.getState().consent).toBe('off');
    expect(await useStats.getState().clearHistory()).toBe(false);
    error.mockRestore();
  });

  it('loadRecap summarises the period', async () => {
    const now = new Date();
    const summary = await useStats.getState().loadRecap({ kind: 'year', year: now.getFullYear() });
    expect(summary.plays).toBe(1);
  });

  it('loadInsights includes the history before the period', async () => {
    await repo.put({ ...record, id: 'old', startedAt: new Date(2020, 0, 5).getTime() });
    const year = new Date().getFullYear();
    const insights = await useStats.getState().loadInsights({ kind: 'year', year });
    expect(insights.recap.plays).toBe(1);
    expect(insights.firstRecordAt).toBe(new Date(2020, 0, 5).getTime());
    expect(insights.partial).toBe(false);
  });

  it('loadPlayMonths lists the months with a listen that was not skipped', async () => {
    const on = (y: number, m: number) => new Date(y, m, 15).getTime();
    await repo.put({ ...record, id: 'a', startedAt: on(2021, 2) });
    await repo.put({ ...record, id: 'b', startedAt: on(2021, 2) });
    await repo.put({ ...record, id: 'c', startedAt: on(2020, 10) });
    await repo.put({ ...record, id: 'd', startedAt: on(2022, 0), skipped: true });
    const now = new Date(record.startedAt);
    const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    expect(await useStats.getState().loadPlayMonths()).toEqual(['2020-11', '2021-03', current]);
  });
});
