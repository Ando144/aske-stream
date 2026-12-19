import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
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
    plays = 0;
    pauses = 0;
    listeners = new Map<string, Array<() => void>>();
    addEventListener(type: string, fn: () => void) {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
    }
    removeEventListener() {}
    emit(type: string) {
      for (const fn of this.listeners.get(type) ?? []) fn();
    }
    pause() {
      this.pauses++;
    }
    canPlayType() {
      return '';
    }
    play() {
      this.plays++;
      return Promise.resolve();
    }
  }
  const g = globalThis as Record<string, unknown>;
  g.Audio = FakeAudio;
  g.window = { addEventListener() {} };
  g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  g.URL = Object.assign(URL, { revokeObjectURL() {} });
  return { online: true, toasts: [] as string[], downloaded: new Set<string>() };
});

vi.mock('../src/storage/media', () => ({
  resolveAudio: async (track: { id: string; locations: object }) =>
    Object.keys(track.locations).length || h.downloaded.has(track.id)
      ? `https://x/${track.id}`
      : null,
}));
vi.mock('../src/stores/connectivity', () => ({ canUseNetwork: () => h.online }));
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
  return { useLibrary: create(() => ({ loaded: true, tracks: {}, order: [] })) };
});
vi.mock('../src/stores/offline', async () => {
  const { create } = await import('zustand');
  return {
    LISTENED_THRESHOLD: 0.8,
    setProtectedProvider() {},
    useOffline: create(() => ({ ready: true, entries: {}, scheduleRun() {} })),
  };
});
vi.mock('../src/stores/podcasts', async () => {
  const { create } = await import('zustand');
  return { resumePosition: () => 0, usePodcasts: create(() => ({ rate: 1, setRate() {} })) };
});
vi.mock('../src/stores/prefs', async () => {
  const { create } = await import('zustand');
  return { usePrefs: create(() => ({ dataSaver: false })) };
});
vi.mock('../src/stores/radio', () => ({ catalog: { click: async () => {} } }));
vi.mock('../src/stores/ui', () => ({ toast: (msg: string) => void h.toasts.push(msg) }));
vi.mock('../src/stores/similar', () => ({ findSuggestion: () => undefined }));
vi.mock('../src/native/platform', () => ({ isNative: false }));
vi.mock('../src/lib/power', () => ({ mayRotateOfflineNow: () => false }));

import { t } from '../src/i18n';
import { audio } from '../src/player/runtime';
import { registerSuggestionGate, type GateStatus } from '../src/player/suggestionGate';
import type { WaitOutcome } from '../src/similar/wait';
import type { LocalTrack } from '../src/storage/types';
import { useLibrary } from '../src/stores/library';
import { usePlayer } from '../src/stores/player';

const own = ['t0', 't1', 't2'];
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let initial: ReturnType<typeof usePlayer.getState>;
let status: Map<string, GateStatus>;
let settle: Map<string, (outcome: WaitOutcome) => void>;
let cancelled: string[];

beforeAll(() => {
  initial = usePlayer.getState();
});

beforeEach(() => {
  h.online = true;
  h.toasts.length = 0;
  h.downloaded.clear();
  status = new Map([['sg-a', 'pending']]);
  settle = new Map();
  cancelled = [];
  registerSuggestionGate({
    status: (id) => status.get(id) ?? 'none',
    wait: (id, signal) =>
      new Promise((resolve) => {
        settle.set(id, resolve);
        signal.addEventListener('abort', () => {
          cancelled.push(id);
          resolve('cancelled');
        });
      }),
  });
  useLibrary.setState({
    tracks: Object.fromEntries(
      [...own, 'sg-a'].map((id) => [
        id,
        {
          id,
          kind: 'song',
          locations: id === 'sg-a' ? {} : { device: true },
        } as unknown as LocalTrack,
      ]),
    ),
    order: [],
  });
  usePlayer.setState({ ...initial, shuffleCycles: {}, queue: [], contextInfo: null }, true);
  usePlayer.getState().playTracks(own, 't0', { shuffle: false });
  usePlayer.getState().setUpcoming(['sg-a', 't1', 't2'], ['sg-a']);
});

afterEach(() => registerSuggestionGate(null));

const goToSuggestion = async () => {
  await flush();
  h.toasts.length = 0;
  (audio as unknown as { pauses: number }).pauses = 0;
  usePlayer.getState().next();
  await flush();
};

describe('waiting for a pending suggestion', () => {
  it('stops on the suggestion, prepares it and does not skip it', async () => {
    await goToSuggestion();
    const s = usePlayer.getState();
    expect(s.currentId).toBe('sg-a');
    expect(s.preparingId).toBe('sg-a');
    expect((audio as unknown as { pauses: number }).pauses).toBeGreaterThan(0);
    expect(h.toasts).not.toContain(t('playback.skippedUnavailable', { title: '' }));
    expect(h.toasts).toEqual([]);
  });

  it('plays it once it is ready', async () => {
    await goToSuggestion();
    h.downloaded.add('sg-a');
    status.set('sg-a', 'none');
    settle.get('sg-a')!('ready');
    await flush();
    const s = usePlayer.getState();
    expect(s.preparingId).toBeNull();
    expect(s.currentId).toBe('sg-a');
    expect(audio.src).toBe('https://x/sg-a');
    expect((audio as unknown as { plays: number }).plays).toBeGreaterThan(0);
  });

  it('keeps "Preparing" when the audio fires its queued pause event, then plays', async () => {
    await goToSuggestion();
    (audio as unknown as { emit(t: string): void }).emit('pause');
    let s = usePlayer.getState();
    expect(s.isPlaying).toBe(true);
    expect(s.buffering).toBe(true);
    h.downloaded.add('sg-a');
    status.set('sg-a', 'none');
    settle.get('sg-a')!('ready');
    await flush();
    s = usePlayer.getState();
    expect(s.currentId).toBe('sg-a');
    expect(audio.src).toBe('https://x/sg-a');
    expect((audio as unknown as { plays: number }).plays).toBeGreaterThan(0);
  });

  it('does not play the next song after a failure if the user paused while waiting', async () => {
    await goToSuggestion();
    usePlayer.getState().pause();
    (audio as unknown as { plays: number }).plays = 0;
    status.set('sg-a', 'failed');
    settle.get('sg-a')!('failed');
    await flush();
    expect(usePlayer.getState().currentId).toBe('t1');
    expect(usePlayer.getState().isPlaying).toBe(false);
    expect((audio as unknown as { plays: number }).plays).toBe(0);
  });

  it.each<WaitOutcome>(['failed', 'timeout'])('warns and moves on after %s', async (outcome) => {
    await goToSuggestion();
    status.set('sg-a', 'failed');
    settle.get('sg-a')!(outcome);
    await flush();
    const s = usePlayer.getState();
    expect(
      h.toasts.some((m) => m.includes(t('similar.couldNotPrepare', { title: '' }).slice(0, 12))),
    ).toBe(true);
    expect(s.preparingId).toBeNull();
    expect(s.currentId).toBe('t1');
  });

  it('cancels the wait without any warning when the user presses next', async () => {
    await goToSuggestion();
    usePlayer.getState().next();
    await flush();
    expect(cancelled).toEqual(['sg-a']);
    expect(h.toasts).toEqual([]);
    expect(usePlayer.getState().currentId).toBe('t1');
    expect(usePlayer.getState().preparingId).toBeNull();
  });

  it('skips a pending suggestion when there is no network', async () => {
    h.online = false;
    await flush();
    usePlayer.getState().next();
    await flush();
    expect(usePlayer.getState().currentId).toBe('t1');
    expect(h.toasts).toContain(t('playback.skippedOffline', { title: '' }));
  });
});

describe('similarOn', () => {
  it('is on after setUpcoming and off after changing list', () => {
    expect(usePlayer.getState().similarOn).toBe(true);
    usePlayer.getState().playTracks(['t1', 't2'], 't1');
    expect(usePlayer.getState().similarOn).toBe(false);
  });
});
