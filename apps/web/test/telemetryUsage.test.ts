import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { create } from 'zustand';

const h = vi.hoisted(() => ({ prefs: new Map<string, unknown>() }));
const stores = vi.hoisted(() => ({}) as Record<string, any>); // eslint-disable-line

vi.mock('../src/lib/storage', () => ({
  loadValue: (key: string, fallback: unknown) => h.prefs.get(key) ?? fallback,
  savePref: (key: string, value: unknown) => void h.prefs.set(key, value),
}));
vi.mock('../src/stores/stats', () => {
  stores.stats = create(() => ({ consent: 'on', extra: 'on', detail: 'on' }));
  return {
    useStats: stores.stats,
    maySendTelemetry: (c: string) => c === 'on',
    maySendExtra: (c: string, e: string) => c === 'on' && e === 'on',
    detailAllowed: () => stores.stats.getState().detail === 'on',
  };
});
vi.mock('../src/stores/player', () => {
  stores.player = create(() => ({ mode: 'idle', currentId: null, station: null }));
  return { usePlayer: stores.player };
});
vi.mock('../src/stores/library', () => {
  stores.library = create(() => ({
    tracks: { p1: { kind: 'podcast' }, p2: { kind: 'podcast' }, s1: { kind: 'music' } },
  }));
  return { useLibrary: stores.library };
});
vi.mock('../src/stores/keep', () => {
  stores.keep = create(() => ({ sending: {} }));
  return { useKeep: stores.keep };
});
vi.mock('../src/stores/jam', () => {
  stores.jam = create(() => ({ session: null }));
  return { useJam: stores.jam };
});
vi.mock('../src/stores/study', () => {
  stores.study = create(() => ({ phase: 'idle' }));
  return { useStudy: stores.study };
});
vi.mock('../src/stores/downloads', () => {
  stores.downloads = create(() => ({ jobs: [] }));
  return { useDownloads: stores.downloads };
});

import {
  clearErrorDetails,
  countError,
  restoreErrorDetails,
  takeErrorCounts,
  takeErrorDetails,
} from '../src/telemetry/errors';
import { takeSuccesses } from '../src/telemetry/detail';
import {
  clearFeatureCounts,
  countFeature,
  featureCountsFor,
  startUsageWatch,
} from '../src/telemetry/usage';

const NOW = new Date(2026, 11, 16, 12).getTime();
const counts = () => featureCountsFor('2026-12');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  h.prefs.clear();
  stores.stats.setState({ consent: 'on', extra: 'on', detail: 'on' });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('feature counters', () => {
  it.each([
    ['on', 'ask'],
    ['on', 'off'],
    ['off', 'on'],
  ])('stores nothing with consent %s and extra %s', (consent, extra) => {
    stores.stats.setState({ consent, extra });
    countFeature('radio');
    expect(h.prefs.has('telemetry-usage')).toBe(false);
  });

  it('adds up per local month and clears', () => {
    countFeature('radio');
    countFeature('radio');
    countFeature('study', new Date(2026, 10, 20).getTime());
    expect(counts()).toEqual({ radio: 2 });
    expect(featureCountsFor('2026-11')).toEqual({ study: 1 });
    clearFeatureCounts();
    expect(counts()).toEqual({});
  });

  it('drops months older than the previous one by itself', () => {
    countFeature('radio');
    vi.setSystemTime(new Date(2027, 1, 2));
    expect(counts()).toEqual({});
    countFeature('study');
    expect(Object.keys(h.prefs.get('telemetry-usage') as object)).toEqual(['2027-02']);
  });

  it('ignores damaged saved values', () => {
    h.prefs.set('telemetry-usage', { '2026-12': { radio: 'x', study: 3, unknown: 4 } });
    expect(counts()).toEqual({ study: 3 });
  });
});

describe('usage watch', () => {
  let stop: () => void;
  beforeEach(() => {
    stores.player.setState({
      mode: 'idle',
      currentId: null,
      station: null,
      isPlaying: false,
      buffering: false,
    });
    stores.jam.setState({ session: null });
    stores.study.setState({ phase: 'idle' });
    stores.downloads.setState({ jobs: [] });
    stop = startUsageWatch();
  });
  afterEach(() => stop());

  it('counts radio starts and station changes', () => {
    stores.player.setState({ mode: 'radio', station: { key: 'a' }, buffering: true });
    stores.player.setState({ position: 3 });
    stores.player.setState({ station: { key: 'b' }, buffering: true });
    expect(counts()).toEqual({ radio: 2 });
  });

  it('does not count a player restored in radio mode', () => {
    stores.player.setState({
      mode: 'radio',
      station: { key: 'a' },
      isPlaying: false,
      buffering: false,
    });
    expect(counts()).toEqual({});
    stores.player.setState({ station: { key: 'b' }, buffering: true });
    expect(counts()).toEqual({ radio: 1 });
  });

  it('counts podcasts but not songs', () => {
    stores.player.setState({ mode: 'track', currentId: 's1' });
    stores.player.setState({ currentId: 'p1' });
    stores.player.setState({ position: 3 });
    stores.player.setState({ currentId: 'p2' });
    expect(counts()).toEqual({ podcast: 2 });
  });

  it('counts hosted and joined Jams once per session', () => {
    stores.jam.setState({ session: { role: 'host', memberId: 'a' } });
    stores.jam.setState({ session: { role: 'host', memberId: 'a' } });
    stores.jam.setState({ session: null });
    stores.jam.setState({ session: { role: 'guest', memberId: 'b' } });
    expect(counts()).toEqual({ jam_host: 1, jam_join: 1 });
  });

  it.each([
    ['host', 'jam_host'],
    ['guest', 'jam_join'],
  ])('does not count a %s Jam restored on app start', (role, feature) => {
    const saved = { role, memberId: 'm1' };
    h.prefs.set('jam-session-v1', saved);
    stores.jam.setState({ session: { ...saved } });
    expect(counts()).toEqual({});
    stores.jam.setState({ session: null });
    // useJam.connect() publishes the session before saving it, so the old one is still stored.
    stores.jam.setState({ session: { role, memberId: 'm2' } });
    expect(counts()).toEqual({ [feature]: 1 });
  });

  it('counts a finished study session', () => {
    stores.study.setState({ phase: 'running' });
    stores.study.setState({ phase: 'done' });
    stores.study.setState({ phase: 'done' });
    expect(counts()).toEqual({ study: 1 });
  });

  it('counts each download once', () => {
    const at = (status: string) => stores.downloads.setState({ jobs: [{ id: 'j', status }] });
    for (const status of ['queued', 'downloading', 'downloaded', 'saving', 'done']) at(status);
    at('queued');
    at('done');
    expect(counts()).toEqual({ youtube_download: 1 });
  });

  it('does not count jobs restored as finished, nor ones saved after a restart', () => {
    stores.downloads.setState({ jobs: [{ id: 'old', status: 'saving' }] });
    stores.downloads.setState({ jobs: [{ id: 'old', status: 'done' }] });
    expect(counts()).toEqual({});
  });

  it('stops counting after stop', () => {
    stop();
    stores.study.setState({ phase: 'done' });
    expect(counts()).toEqual({});
  });
});

describe('error details', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', { onLine: true });
  });

  it.each(['ask', 'off'])('keeps the plain count but no detail with extra %s', (extra) => {
    stores.stats.setState({ extra });
    countError('play', new TypeError('Failed to fetch'));
    expect(h.prefs.has('telemetry-error-details')).toBe(false);
    expect(takeErrorCounts()).toEqual({ play: 1 });
  });

  it('adds up by area and cause, and taking empties them', () => {
    countError('save', new TypeError('Failed to fetch'));
    countError('save', new TypeError('Failed to fetch'));
    countError('play');
    expect(takeErrorDetails()).toEqual([
      { area: 'save', cause: 'network', count: 2 },
      { area: 'play', cause: 'other', count: 1 },
    ]);
    expect(takeErrorDetails()).toEqual([]);
  });

  it('keeps the 10 entries with the highest counts', () => {
    const causes = ['offline', 'network', 'auth', 'not_found', 'storage_full', 'format'] as const;
    const all = (['play', 'save'] as const).flatMap((area) =>
      causes.map((cause, i) => ({ area, cause, count: i + 1 })),
    );
    restoreErrorDetails(all);
    const taken = takeErrorDetails();
    expect(taken).toHaveLength(10);
    expect(Math.min(...taken.map((d) => d.count))).toBe(2);
  });

  it('keeps the entries beyond 10 for the next report', () => {
    const causes = ['offline', 'network', 'auth', 'not_found', 'storage_full', 'format'] as const;
    const all = (['play', 'save'] as const).flatMap((area) =>
      causes.map((cause, i) => ({ area, cause, count: i + 1 })),
    );
    restoreErrorDetails(all);
    const first = takeErrorDetails();
    const second = takeErrorDetails();
    expect(second).toHaveLength(2);
    expect([...first, ...second]).toHaveLength(all.length);
    expect([...first, ...second]).toEqual(expect.arrayContaining(all));
    expect(takeErrorDetails()).toEqual([]);
  });

  it('restores on top of new ones and clears', () => {
    countError('play');
    restoreErrorDetails([{ area: 'play', cause: 'other', count: 4 }]);
    expect(takeErrorDetails()).toEqual([{ area: 'play', cause: 'other', count: 5 }]);
    countError('play');
    clearErrorDetails();
    expect(takeErrorDetails()).toEqual([]);
  });
});

describe('data of the updated policy', () => {
  let stop: () => void;
  beforeEach(() => {
    stores.player.setState({ similarOn: false, contextInfo: null });
    stores.keep.setState({ sending: {} });
    stores.downloads.setState({ jobs: [] });
    stop = startUsageWatch();
  });
  afterEach(() => stop());

  const useEverything = () => {
    stores.player.setState({ similarOn: true });
    stores.player.setState({ contextInfo: { path: '/mix/daily' } });
    stores.player.setState({ position: 3 });
    stores.keep.setState({ sending: { v1: true } });
    stores.keep.setState({ sending: {} });
    for (const status of ['downloading', 'downloaded', 'saving', 'done']) {
      stores.downloads.setState({ jobs: [{ id: 'j1', status }] });
    }
  };

  it('counts each use, download and save once', () => {
    useEverything();
    expect(counts()).toEqual({ similar: 1, mix: 1, similar_saved: 1, youtube_download: 1 });
    expect(takeSuccesses()).toEqual({ download: 1, save: 1 });
    expect(takeSuccesses()).toEqual({});
  });

  it.each(['ask', 'off'])('counts none of it with the answer in "%s"', (detail) => {
    stores.stats.setState({ detail });
    useEverything();
    expect(counts()).toEqual({ youtube_download: 1 });
    expect(takeSuccesses()).toEqual({});
  });
});
