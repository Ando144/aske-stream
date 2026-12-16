import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStatsRepo, type StatsRepo } from '../src/stats/repo';
import { setStatsRepo, useStats, type StatsConsent } from '../src/stores/stats';

const h = vi.hoisted(() => ({
  prefs: new Map<string, unknown>(),
  hubFetch: vi.fn(),
  hubAvailable: vi.fn(() => true),
}));

vi.mock('../src/lib/storage', () => ({
  loadValue: (key: string, fallback: unknown) => h.prefs.get(key) ?? fallback,
  savePref: (key: string, value: unknown) => void h.prefs.set(key, value),
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/i18n', () => ({ t: (key: string) => key }));
vi.mock('../src/native/platform', () => ({ isNative: false }));
vi.mock('../src/hub/client', () => ({ hubFetch: h.hubFetch, hubAvailable: h.hubAvailable }));
// The extended data has its own tests; these two would pull in most of the app's stores.
vi.mock('../src/telemetry/profile', () => ({ buildProfile: vi.fn() }));
vi.mock('../src/telemetry/usage', () => ({
  clearFeatureCounts: vi.fn(),
  featureCountsFor: () => ({}),
  startUsageWatch: () => () => undefined,
}));

import { countError, restoreErrorCounts, takeErrorCounts } from '../src/telemetry/errors';
import {
  forgetInstallKey,
  getOrCreateInstallKey,
  readInstallKey,
} from '../src/telemetry/installKey';
import { maybeReport, startTelemetry, waitForTelemetry } from '../src/telemetry/report';

const MINUTE = 60_000;
const HOUR = 3600_000;
const NOW = new Date(2026, 11, 16, 12).getTime();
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

async function setConsent(consent: StatsConsent): Promise<void> {
  useStats.setState({ consent });
  await waitForTelemetry();
}

beforeEach(async () => {
  await waitForTelemetry();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  h.hubFetch.mockReset().mockResolvedValue(undefined);
  h.hubAvailable.mockReturnValue(true);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
  useStats.setState({ consent: 'on' });
  await waitForTelemetry();
  h.prefs.clear();
  h.prefs.set('telemetry-since', new Date(2026, 0, 1).getTime());
  h.hubFetch.mockClear();
  repo = memoryStatsRepo();
  setStatsRepo(repo);
  await addListen('a', NOW - HOUR);
});

describe('install key', () => {
  it('is 64 hex characters, stable until forgotten', () => {
    const key = getOrCreateInstallKey();
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(getOrCreateInstallKey()).toBe(key);
    forgetInstallKey();
    expect(readInstallKey()).toBeNull();
  });
});

describe.each(['unset', 'legacy', 'off'] as const)('with consent %s', (consent) => {
  it('sends nothing, not even kept history, and counts no failures', async () => {
    useStats.setState({ consent });
    await waitForTelemetry();
    h.hubFetch.mockClear();
    countError('play');
    await maybeReport();
    expect(h.hubFetch).not.toHaveBeenCalled();
    expect(takeErrorCounts()).toEqual({});
    expect(readInstallKey()).toBeNull();
  });
});

describe('maybeReport', () => {
  it('sends version, platform, months, errors and the device key', async () => {
    countError('play');
    countError('play');
    countError('save');
    await maybeReport();
    expect(h.hubFetch).toHaveBeenCalledTimes(1);
    expect(h.hubFetch).toHaveBeenCalledWith('/telemetry', {
      method: 'POST',
      headers: { 'X-Device-Key': readInstallKey() },
      json: {
        appVersion: __APP_VERSION__,
        platform: 'web',
        months: [expect.objectContaining({ month: '2026-12', plays: 1, minutes: 2 })],
        errors: { play: 2, save: 1 },
      },
    });
  });

  it('sends at most once every 20 hours', async () => {
    await maybeReport();
    vi.setSystemTime(NOW + 19 * HOUR);
    await maybeReport();
    expect(calls('POST')).toHaveLength(1);
    vi.setSystemTime(NOW + 20 * HOUR);
    await maybeReport();
    expect(calls('POST')).toHaveLength(2);
  });

  it('sends after 15 minutes if there are new listens', async () => {
    await maybeReport();
    await addListen('b', NOW + 60_000);
    vi.setSystemTime(NOW + 14 * MINUTE);
    await maybeReport();
    expect(calls('POST')).toHaveLength(1);
    vi.setSystemTime(NOW + 15 * MINUTE);
    await maybeReport();
    expect(calls('POST')).toHaveLength(2);
  });

  it('notices a listen that was already sent and has grown since', async () => {
    await maybeReport();
    const [record] = await repo.listBetween(0, NOW);
    await repo.put({ ...record!, listenedSec: record!.listenedSec + 60 });
    vi.setSystemTime(NOW + 15 * MINUTE);
    await maybeReport();
    expect(calls('POST')).toHaveLength(2);
  });

  it('does not repeat the same listens every 15 minutes', async () => {
    await maybeReport();
    await addListen('b', NOW + 60_000);
    vi.setSystemTime(NOW + 15 * MINUTE);
    await maybeReport();
    vi.setSystemTime(NOW + 30 * MINUTE);
    await maybeReport();
    expect(calls('POST')).toHaveLength(2);
  });

  it('retries new listens if the early report fails', async () => {
    await maybeReport();
    await addListen('b', NOW + 60_000);
    h.hubFetch.mockRejectedValueOnce(new Error('offline'));
    vi.setSystemTime(NOW + 15 * MINUTE);
    await maybeReport();
    vi.setSystemTime(NOW + 16 * MINUTE);
    await maybeReport();
    expect(calls('POST')).toHaveLength(3);
  });

  it('adds the previous month as soon as the month changes', async () => {
    const before = new Date(2026, 10, 30, 23).getTime();
    await addListen('nov', before - HOUR);
    h.prefs.set('telemetry-last', before);
    vi.setSystemTime(new Date(2026, 11, 1, 1).getTime());
    await addListen('dec', Date.now() - 1000);
    await maybeReport();
    const [, opts] = calls('POST')[0]!;
    const months = (opts as { json: { months: { month: string }[] } }).json.months;
    expect(months.map((m) => m.month)).toEqual(['2026-12', '2026-11']);
  });

  it('does nothing without a Hub', async () => {
    h.hubAvailable.mockReturnValue(false);
    await maybeReport();
    expect(h.hubFetch).not.toHaveBeenCalled();
  });

  it('does not send if consent is withdrawn while the history is being read', async () => {
    let release = () => {};
    setStatsRepo({
      ...repo,
      listBetween: () => new Promise((resolve) => (release = () => resolve([]))),
    });
    const running = maybeReport();
    await new Promise((r) => setTimeout(r, 0));
    useStats.setState({ consent: 'off' });
    release();
    await running;
    await waitForTelemetry();
    expect(calls('POST')).toHaveLength(0);
  });
});

describe('listens from before the yes', () => {
  const sentMonths = (call: number) =>
    (calls('POST')[call]![1] as { json: { months: unknown[] } }).json.months;

  beforeEach(async () => {
    startTelemetry();
    await waitForTelemetry();
    await setConsent('legacy');
    h.prefs.clear();
    h.hubFetch.mockClear();
  });

  it('are left out of the report, even within the same month', async () => {
    await setConsent('on');
    expect(sentMonths(0)).toEqual([]);
    vi.setSystemTime(NOW + 20 * HOUR);
    await addListen('after', NOW + HOUR);
    await maybeReport();
    expect(sentMonths(1)).toEqual([expect.objectContaining({ month: '2026-12', plays: 1 })]);
  });

  it('include a listen that started before the yes, but not one starting with it', async () => {
    await addListen('just-before', NOW - 1);
    await addListen('same-instant', NOW);
    await setConsent('on');
    expect(sentMonths(0)).toEqual([expect.objectContaining({ plays: 1 })]);
  });

  it('are left out of the previous month too', async () => {
    await addListen('nov', new Date(2026, 10, 30, 20).getTime());
    await setConsent('on');
    h.prefs.set('telemetry-last', new Date(2026, 10, 30, 23).getTime());
    await maybeReport();
    expect(sentMonths(1)).toEqual([]);
  });

  it('are measured from the latest yes', async () => {
    await setConsent('on');
    await setConsent('off');
    await addListen('while-off', NOW + HOUR);
    vi.setSystemTime(NOW + 2 * HOUR);
    h.hubFetch.mockClear();
    await setConsent('on');
    expect(sentMonths(0)).toEqual([]);
    expect(h.prefs.get('telemetry-since')).toBe(NOW + 2 * HOUR);
  });

  it('are all left out if the date of the yes is missing', async () => {
    await setConsent('on');
    h.prefs.clear();
    h.hubFetch.mockClear();
    await maybeReport();
    expect(sentMonths(0)).toEqual([]);
    expect(h.prefs.get('telemetry-since')).toBe(NOW);
  });
});

describe('error counters', () => {
  it('survive a failed report', async () => {
    countError('download');
    h.hubFetch.mockRejectedValueOnce(new Error('network'));
    await maybeReport();
    expect(takeErrorCounts()).toEqual({ download: 1 });
  });

  it('are zero after a successful one', async () => {
    countError('download');
    await maybeReport();
    expect(takeErrorCounts()).toEqual({});
  });

  it('are capped when restored', () => {
    restoreErrorCounts({ play: 9_999 });
    restoreErrorCounts({ play: 9_999 });
    expect(takeErrorCounts()).toEqual({ play: 10_000 });
  });
});

describe('withdrawing consent', () => {
  beforeEach(async () => {
    startTelemetry();
    await waitForTelemetry();
    h.prefs.clear();
    h.hubFetch.mockClear();
  });

  it('deletes what was sent and forgets the key and the counters', async () => {
    await maybeReport();
    const key = readInstallKey();
    countError('play');
    await setConsent('off');
    expect(calls('DELETE')).toEqual([
      ['/telemetry', { method: 'DELETE', headers: { 'X-Device-Key': key } }],
    ]);
    expect(readInstallKey()).toBeNull();
    expect(takeErrorCounts()).toEqual({});
    expect(h.prefs.get('telemetry-erase-pending')).toBe(false);
  });

  it('keeps the erase pending without network and retries it when back online', async () => {
    await maybeReport();
    const key = readInstallKey();
    h.hubFetch.mockRejectedValueOnce(new Error('network'));
    await setConsent('off');
    expect(h.prefs.get('telemetry-erase-pending')).toBe(true);
    expect(readInstallKey()).toBe(key);
    window.dispatchEvent(new Event('online'));
    await waitForTelemetry();
    expect(calls('DELETE')).toHaveLength(2);
    expect(h.prefs.get('telemetry-erase-pending')).toBe(false);
    expect(readInstallKey()).toBeNull();
  });

  it('retries a pending erase on startup', async () => {
    useStats.setState({ consent: 'off' });
    await waitForTelemetry();
    h.prefs.set('telemetry-key', 'a'.repeat(64));
    h.prefs.set('telemetry-erase-pending', true);
    startTelemetry();
    await waitForTelemetry();
    expect(calls('DELETE')).toHaveLength(1);
  });

  it('does not report again until a pending erase has gone through', async () => {
    await maybeReport();
    h.hubFetch.mockRejectedValue(new Error('network'));
    await setConsent('off');
    h.hubFetch.mockClear();
    await setConsent('on');
    expect(calls('POST')).toHaveLength(0);
  });

  it('deletes after a report that was already in flight', async () => {
    let finish = () => {};
    h.hubFetch.mockImplementationOnce(() => new Promise<void>((r) => (finish = r)));
    const running = maybeReport();
    await vi.waitFor(() => expect(calls('POST')).toHaveLength(1));
    useStats.setState({ consent: 'off' });
    expect(calls('DELETE')).toHaveLength(0);
    finish();
    await running;
    await waitForTelemetry();
    expect(calls('DELETE')).toHaveLength(1);
    expect(h.prefs.get('telemetry-last')).toBeFalsy();
  });

  it.each(['unset', 'legacy'] as const)('a "no" from %s deletes nothing', async (from) => {
    await setConsent(from);
    h.hubFetch.mockClear();
    await setConsent('off');
    expect(h.hubFetch).not.toHaveBeenCalled();
  });
});

// Last: it leaves the telemetry listeners running.
describe('periodic check', () => {
  it('checks on a timer while the app stays open', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(NOW);
    startTelemetry();
    await waitForTelemetry();
    await addListen('b', NOW + 60_000);
    await vi.advanceTimersByTimeAsync(20 * MINUTE);
    await waitForTelemetry();
    expect(calls('POST')).toHaveLength(2);
  });
});
