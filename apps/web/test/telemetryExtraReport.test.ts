import type { TelemetryExtra, TelemetryProfile } from '@aske/shared/telemetryExtra';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStatsRepo, type StatsRepo } from '../src/stats/repo';
import { setStatsRepo, useStats } from '../src/stores/stats';

const h = vi.hoisted(() => ({
  prefs: new Map<string, unknown>(),
  hubFetch: vi.fn(),
  buildProfile: vi.fn(),
  startUsageWatch: vi.fn(),
  stopUsageWatch: vi.fn(),
}));

vi.mock('../src/lib/storage', () => ({
  loadValue: (key: string, fallback: unknown) => h.prefs.get(key) ?? fallback,
  savePref: (key: string, value: unknown) => void h.prefs.set(key, value),
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/i18n', () => ({ t: (key: string) => key }));
vi.mock('../src/native/platform', () => ({ isNative: false }));
vi.mock('../src/hub/client', () => ({ hubFetch: h.hubFetch, hubAvailable: () => true }));
vi.mock('../src/telemetry/profile', () => ({ buildProfile: h.buildProfile }));
vi.mock('../src/telemetry/usage', async () => {
  const { loadValue, savePref } = await import('../src/lib/storage');
  return {
    startUsageWatch: h.startUsageWatch,
    clearFeatureCounts: () => savePref('telemetry-usage', {}),
    featureCountsFor: (month: string) =>
      loadValue<Record<string, unknown>>('telemetry-usage', {})[month] ?? {},
  };
});

import { countSuccess, takeSuccesses } from '../src/telemetry/detail';
import { countError, takeErrorDetails } from '../src/telemetry/errors';
import { readInstallKey } from '../src/telemetry/installKey';
import { maybeReport, startTelemetry, waitForTelemetry } from '../src/telemetry/report';

const HOUR = 3600_000;
const NOW = new Date(2026, 11, 16, 12).getTime();
const PROFILE: TelemetryProfile = {
  tracks: 3,
  playlists: 1,
  homes: ['device'],
  language: 'es',
  groups: 0,
  device: { os: 'linux', osVersion: '', model: '', browser: 'firefox', browserVersion: '140' },
};
let repo: StatsRepo;

async function addListen(id: string, startedAt: number): Promise<void> {
  await repo.put({
    id,
    trackId: id,
    title: 'Song',
    artist: 'Band',
    album: '',
    startedAt,
    listenedSec: 120,
    durationSec: 180,
    skipped: false,
  });
}

const calls = (method: string) =>
  h.hubFetch.mock.calls.filter(([, opts]) => (opts as { method: string }).method === method);
const sentExtra = (call: number) =>
  (calls('POST')[call]![1] as { json: { extra?: TelemetryExtra } }).json.extra;

async function setExtra(on: boolean): Promise<void> {
  useStats.getState().setExtra(on);
  await waitForTelemetry();
}

beforeEach(async () => {
  await waitForTelemetry();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  h.hubFetch.mockReset().mockResolvedValue(undefined);
  h.buildProfile.mockReset().mockResolvedValue(PROFILE);
  h.stopUsageWatch.mockReset();
  h.startUsageWatch.mockReset().mockReturnValue(h.stopUsageWatch);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  vi.stubGlobal('navigator', { onLine: true });
  useStats.setState({ consent: 'on', extra: 'ask', detail: 'ask' });
  repo = memoryStatsRepo();
  setStatsRepo(repo);
  startTelemetry();
  await waitForTelemetry();
  h.prefs.clear();
  h.prefs.set('telemetry-since', new Date(2026, 0, 1).getTime());
  h.hubFetch.mockClear();
});

describe('extended report', () => {
  it('is absent while the question is unanswered', async () => {
    await maybeReport();
    expect(calls('POST')).toHaveLength(1);
    expect(sentExtra(0)).toBeUndefined();
  });

  it('is sent as soon as it is allowed', async () => {
    await setExtra(true);
    expect(h.prefs.get('telemetry-extra-since')).toBe(NOW);
    expect(sentExtra(0)).toEqual({ profile: PROFILE, habits: [], errors: [] });
  });

  it('leaves out listens from before the extended yes', async () => {
    await addListen('before', NOW - HOUR);
    await setExtra(true);
    expect(sentExtra(0)?.habits).toEqual([]);
    await addListen('after', NOW + HOUR);
    vi.setSystemTime(NOW + 20 * HOUR);
    await maybeReport();
    expect(sentExtra(1)?.habits).toEqual([
      expect.objectContaining({ month: '2026-12', sessions: 1, sessionMinutes: 2 }),
    ]);
  });

  it('leaves out listens from before the basic yes, if that one is later', async () => {
    await setExtra(true);
    h.prefs.set('telemetry-since', NOW + 2 * HOUR);
    await addListen('between', NOW + HOUR);
    vi.setSystemTime(NOW + 20 * HOUR);
    await maybeReport();
    expect(sentExtra(1)?.habits).toEqual([]);
  });

  it('keeps a month that only has feature uses', async () => {
    await setExtra(true);
    h.prefs.set('telemetry-usage', { '2026-12': { radio: 2 } });
    vi.setSystemTime(NOW + 20 * HOUR);
    await maybeReport();
    expect(sentExtra(1)?.habits).toEqual([
      expect.objectContaining({ month: '2026-12', features: { radio: 2 } }),
    ]);
  });

  it('is left out, and the basic report still goes, if the profile cannot be read', async () => {
    const failure = new Error('profile unavailable');
    h.buildProfile.mockRejectedValueOnce(failure);
    await setExtra(true);
    expect(calls('POST')).toHaveLength(1);
    expect(sentExtra(0)).toBeUndefined();
    expect(h.prefs.get('telemetry-last')).toBe(NOW);
    expect(console.warn).toHaveBeenCalledWith('Telemetry profile failed', failure);
  });

  it('is dropped if its permission is withdrawn while the profile is being read', async () => {
    h.buildProfile.mockImplementationOnce(async () => {
      useStats.getState().setExtra(false);
      return PROFILE;
    });
    await setExtra(true);
    expect(calls('POST')).toHaveLength(1);
    expect(sentExtra(0)).toBeUndefined();
  });
});

describe('error details', () => {
  beforeEach(async () => {
    await setExtra(true);
    h.hubFetch.mockClear();
    vi.setSystemTime(NOW + 20 * HOUR);
    countError('play');
  });

  it('are sent once', async () => {
    await maybeReport();
    expect(sentExtra(0)?.errors).toEqual([{ area: 'play', cause: 'other', count: 1 }]);
    expect(takeErrorDetails()).toEqual([]);
  });

  it('go back to the queue if the POST fails, and feature counters stay', async () => {
    const usage = { '2026-12': { radio: 2 } };
    h.prefs.set('telemetry-usage', usage);
    h.hubFetch.mockRejectedValueOnce(new Error('network'));
    await maybeReport();
    expect(takeErrorDetails()).toEqual([{ area: 'play', cause: 'other', count: 1 }]);
    expect(h.prefs.get('telemetry-usage')).toEqual(usage);
  });

  it.each([false, true])('do not come back after an off (on again: %s)', async (again) => {
    h.hubFetch.mockImplementationOnce(() => {
      useStats.getState().setExtra(false);
      if (again) {
        vi.setSystemTime(NOW + 21 * HOUR);
        useStats.getState().setExtra(true);
      }
      return Promise.reject(new Error('network'));
    });
    await maybeReport();
    await waitForTelemetry();
    expect(takeErrorDetails()).toEqual([]);
  });
});

describe('switching off', () => {
  beforeEach(async () => {
    await setExtra(true);
    countError('play');
    h.prefs.set('telemetry-usage', { '2026-12': { radio: 2 } });
  });

  const expectCleared = () => {
    expect(h.prefs.get('telemetry-usage')).toEqual({});
    expect(h.prefs.get('telemetry-error-details')).toEqual([]);
    expect(h.prefs.get('telemetry-extra-since')).toBeNull();
  };

  it('the extended data clears counters, details and its date', async () => {
    await setExtra(false);
    expectCleared();
    expect(calls('DELETE')).toHaveLength(0);
  });

  it('Stats clears them too and deletes what was sent', async () => {
    const key = readInstallKey();
    await useStats.getState().setEnabled(false, { keepHistory: true });
    await waitForTelemetry();
    expectCleared();
    expect(calls('DELETE')).toEqual([
      ['/telemetry', { method: 'DELETE', headers: { 'X-Device-Key': key } }],
    ]);
  });
});

describe('usage watch', () => {
  it('runs while telemetry runs', () => {
    expect(h.startUsageWatch).toHaveBeenCalled();
    h.stopUsageWatch.mockClear();
    startTelemetry();
    expect(h.stopUsageWatch).toHaveBeenCalledTimes(1);
  });
});

describe('data of the updated policy', () => {
  const accept = async () => {
    useStats.getState().acceptUpdate();
    await waitForTelemetry();
  };

  it('is absent with the extended yes only', async () => {
    await setExtra(true);
    expect(sentExtra(0)).not.toHaveProperty('detail');
  });

  it('sends days from the yes on, never from before', async () => {
    await addListen('before', NOW - HOUR);
    await accept();
    expect(sentExtra(0)?.detail).toEqual({ days: [], successes: {} });
    await addListen('after', NOW + HOUR);
    await addListen('next', NOW + 20 * HOUR);
    vi.setSystemTime(NOW + 21 * HOUR);
    await maybeReport();
    const day = { minutes: 2, plays: 1, skipped: 0, offlineMinutes: 0 };
    expect(sentExtra(1)?.detail?.days).toEqual([
      { day: '2026-12-16', ...day },
      { day: '2026-12-17', ...day },
    ]);
  });

  it('sends successes once, and again only if the report failed', async () => {
    await accept();
    countSuccess('download');
    vi.setSystemTime(NOW + 20 * HOUR);
    h.hubFetch.mockRejectedValueOnce(new Error('network'));
    await maybeReport();
    await maybeReport();
    vi.setSystemTime(NOW + 41 * HOUR);
    await maybeReport();
    expect([1, 2, 3].map((n) => sentExtra(n)?.detail?.successes)).toEqual([
      { download: 1 },
      { download: 1 },
      {},
    ]);
  });

  it('turning the statistics off forgets what was pending', async () => {
    await accept();
    countSuccess('save');
    await useStats.getState().setEnabled(false, { keepHistory: true });
    await waitForTelemetry();
    expect(takeSuccesses()).toEqual({});
    expect(h.prefs.get('telemetry-detail-since')).toBeNull();
    expect(calls('DELETE')).toHaveLength(1);
  });
});
