import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const toastSpy = vi.hoisted(() => vi.fn());

// The player store builds a real <audio> element at import time; give it a tiny fake.
vi.hoisted(() => {
  class FakeAudio {
    src = '';
    currentSrc = '';
    currentTime = 0;
    duration = NaN;
    volume = 1;
    muted = false;
    paused = true;
    preload = '';
    playbackRate = 1;
    defaultPlaybackRate = 1;
    addEventListener() {}
    removeEventListener() {}
    pause() {}
    canPlayType() {
      return '';
    }
    play() {
      return Promise.resolve();
    }
  }
  const g = globalThis as Record<string, unknown>;
  g.Audio = FakeAudio;
  g.window = { addEventListener() {} };
  g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  g.URL = Object.assign(URL, { revokeObjectURL() {} });
});

vi.mock('../src/storage/media', () => ({ resolveAudio: async () => 'https://x/audio' }));
vi.mock('../src/player/mediaSession', () => ({
  createMediaSession: () => ({
    keepAwake() {},
    renewAwake() {},
    setPlaybackState() {},
    updatePositionState() {},
    updateMediaSession() {},
    setStalled() {},
    setRetryHandler() {},
  }),
}));
vi.mock('../src/stores/library', async () => {
  const { create } = await import('zustand');
  return {
    useLibrary: create(() => ({
      tracks: {} as Record<string, { id: string; kind?: string; locations: object }>,
      order: [] as string[],
    })),
  };
});
vi.mock('../src/stores/offline', async () => {
  const { create } = await import('zustand');
  return {
    LISTENED_THRESHOLD: 0.8,
    setProtectedProvider() {},
    useOffline: create(() => ({ entries: {}, scheduleRun() {} })),
  };
});
vi.mock('../src/stores/podcasts', async () => {
  const { create } = await import('zustand');
  return {
    resumePosition: () => 0,
    usePodcasts: create(() => ({ rate: 1, setRate() {} })),
  };
});
vi.mock('../src/stores/prefs', async () => {
  const { create } = await import('zustand');
  return { usePrefs: create(() => ({ dataSaver: false })) };
});
vi.mock('../src/stores/radio', () => ({ catalog: { click: async () => {} } }));
vi.mock('../src/stores/ui', () => ({ toast: toastSpy }));
vi.mock('../src/stores/similar', () => ({ findSuggestion: () => undefined }));
vi.mock('../src/native/platform', () => ({ isNative: false }));
vi.mock('../src/lib/power', () => ({ mayRotateOfflineNow: () => false }));

import type { LocalTrack } from '../src/storage/types';
import { useLibrary } from '../src/stores/library';
import { t } from '../src/i18n';
import { usePlayer } from '../src/stores/player';

const own = Array.from({ length: 12 }, (_, i) => `t${i}`);
const picks = ['sg-a', 'sg-b', 'sg-c'];
const all = [...own, ...picks];
const isSuggestion = (id: string) => id.startsWith('sg-');

let initial: ReturnType<typeof usePlayer.getState>;

beforeAll(() => {
  initial = usePlayer.getState();
});

beforeEach(() => {
  toastSpy.mockClear();
  useLibrary.setState({
    tracks: Object.fromEntries(
      all.map((id) => [id, { id, kind: 'song', locations: {} } as unknown as LocalTrack]),
    ),
    order: [],
  });
  usePlayer.setState({ ...initial, shuffleCycles: {}, queue: [], contextInfo: null }, true);
  usePlayer.getState().playTracks(own, 't0', { shuffle: false });
  usePlayer
    .getState()
    .setUpcoming(
      [
        ...own.slice(1, 3),
        'sg-a',
        ...own.slice(3, 6),
        'sg-b',
        ...own.slice(6, 9),
        'sg-c',
        ...own.slice(9),
      ],
      picks,
    );
  toastSpy.mockClear();
});

const upcoming = () => usePlayer.getState().context.slice(usePlayer.getState().index + 1);

describe('setUpcoming', () => {
  it('keeps the played songs and the original list, and marks the added ones', () => {
    const s = usePlayer.getState();
    expect(s.context[0]).toBe('t0');
    expect(s.suggested).toEqual(picks);
    expect(s.original).toEqual(own);
  });

  it('forgets suggested ids that are not in the new list', () => {
    usePlayer.getState().setUpcoming(['t1', 'sg-a'], picks);
    expect(usePlayer.getState().suggested).toEqual(['sg-a']);
  });
});

describe('shuffle with suggestions', () => {
  it('keeps the same suggestions, spread out, when shuffle is turned on and off', () => {
    usePlayer.setState({ shuffle: false });
    usePlayer.getState().toggleShuffle();
    for (const step of ['on', 'off']) {
      const s = usePlayer.getState();
      expect(s.contextShuffled, step).toBe(step === 'on');
      expect([...s.suggested].sort(), step).toEqual(picks);
      expect(s.original).toEqual(own);
      const rest = upcoming();
      expect(rest.filter(isSuggestion).sort()).toEqual(picks);
      expect(rest.filter((id) => !isSuggestion(id)).length).toBe(own.length - 1);
      const gaps = rest.reduce<number[]>(
        (acc, id, i) => (isSuggestion(id) ? [...acc, i] : acc),
        [],
      );
      expect(Math.max(...gaps.map((g, i) => g - (gaps[i - 1] ?? -1)))).toBeLessThanOrEqual(4);
      if (step === 'on') usePlayer.getState().toggleShuffle();
    }
  });

  it('a suggestion that is playing keeps playing at its index', () => {
    usePlayer.getState().playAt(usePlayer.getState().context.indexOf('sg-a'));
    usePlayer.getState().toggleShuffle();
    const s = usePlayer.getState();
    expect(s.currentId).toBe('sg-a');
    expect(s.context[s.index]).toBe('sg-a');
    expect(s.suggested).toContain('sg-a');
    expect(s.context.filter((id) => id === 'sg-a')).toHaveLength(1);
  });
});

describe('moving upcoming songs', () => {
  it('keeps suggestions out of the original list when shuffle is off', () => {
    usePlayer.getState().moveUpcoming(0, 4);
    const s = usePlayer.getState();
    expect(s.original.filter(isSuggestion)).toEqual([]);
    expect(s.suggested).toEqual(picks);
  });
});

describe('changing list', () => {
  it('empties suggested and warns when some were pending', () => {
    usePlayer.getState().playTracks(['t5', 't6'], 't5');
    expect(usePlayer.getState().suggested).toEqual([]);
    expect(toastSpy).toHaveBeenCalledWith(t('similar.removed'));
  });

  it('does not warn when there were none', () => {
    usePlayer.getState().playTracks(['t5', 't6'], 't5');
    toastSpy.mockClear();
    usePlayer.getState().playTracks(['t1', 't2'], 't1');
    expect(toastSpy).not.toHaveBeenCalled();
  });
});

describe('stopSimilar', () => {
  const playSuggestion = () =>
    usePlayer.getState().playAt(usePlayer.getState().context.indexOf('sg-a'));

  it.each([false, true])('keeps the playing suggestion, drops the pending (shuffle %s)', (on) => {
    playSuggestion();
    if (on) {
      usePlayer.setState({ shuffle: false });
      usePlayer.getState().toggleShuffle();
    }
    usePlayer.setState({ queue: ['sg-c'], position: 42 });
    const before = usePlayer.getState();
    toastSpy.mockClear();
    before.stopSimilar();
    const s = usePlayer.getState();
    expect(s.currentId).toBe('sg-a');
    expect(s.index).toBe(before.index);
    expect(s.position).toBe(42);
    expect(s.queue).toEqual(['sg-c']);
    expect(s.original).toEqual(own);
    expect(s.context.slice(0, s.index + 1)).toEqual(before.context.slice(0, before.index + 1));
    expect(upcoming()).toEqual(
      before.context.slice(before.index + 1).filter((id) => !isSuggestion(id)),
    );
    expect(s.suggested).toContain('sg-a');
    expect(s.suggested.every((id) => s.context.indexOf(id) <= s.index)).toBe(true);
    expect(s.similarOn).toBe(false);
    expect(toastSpy).not.toHaveBeenCalled();
  });
});
