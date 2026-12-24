import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  class FakeAudio {
    src = '';
    currentSrc = '';
    currentTime = 0;
    duration = NaN;
    volume = 1;
    muted = false;
    paused = true;
    ended = false;
    error: object | null = null;
    preload = '';
    playbackRate = 1;
    defaultPlaybackRate = 1;
    plays = 0;
    /** Errors thrown by the next calls to play(), in order. */
    failures: Error[] = [];
    listeners = new Map<string, Array<() => void>>();
    addEventListener(type: string, fn: () => void) {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
    }
    removeEventListener() {}
    emit(type: string) {
      for (const fn of this.listeners.get(type) ?? []) fn();
    }
    pause() {
      if (this.paused) return;
      this.paused = true;
      this.emit('pause');
    }
    canPlayType() {
      return '';
    }
    play() {
      this.plays++;
      const failure = this.failures.shift();
      if (failure) return Promise.reject(failure);
      this.paused = false;
      this.emit('play');
      return Promise.resolve();
    }
  }
  const g = globalThis as Record<string, unknown>;
  g.Audio = FakeAudio;
  g.window = { addEventListener() {} };
  g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  g.URL = Object.assign(URL, { revokeObjectURL() {} });
  return { toasts: [] as string[], states: [] as string[], downloaded: new Set<string>() };
});

vi.mock('../src/storage/media', () => ({
  resolveAudio: async (track: { id: string; locations: object }) =>
    Object.keys(track.locations).length || h.downloaded.has(track.id)
      ? `https://x/${track.id}`
      : null,
}));
vi.mock('../src/stores/connectivity', () => ({ canUseNetwork: () => true }));
vi.mock('../src/player/mediaSession', () => ({
  createMediaSession: () => ({
    keepAwake() {},
    renewAwake() {},
    setPlaybackState: (state: string) => void h.states.push(state),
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
import { audio, rt } from '../src/player/runtime';
import { registerSuggestionGate, type GateStatus } from '../src/player/suggestionGate';
import type { WaitOutcome } from '../src/similar/wait';
import type { LocalTrack } from '../src/storage/types';
import { useLibrary } from '../src/stores/library';
import { usePlayer } from '../src/stores/player';

const fake = audio as unknown as {
  plays: number;
  paused: boolean;
  failures: Error[];
  error: object | null;
  currentTime: number;
  emit(type: string): void;
};
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const failure = (name: string) => Object.assign(new Error(name), { name });

let initial: ReturnType<typeof usePlayer.getState>;
let status: Map<string, GateStatus>;
let settle: (outcome: WaitOutcome) => void;

beforeEach(async () => {
  initial ??= usePlayer.getState();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  h.downloaded.clear();
  status = new Map([['sg', 'pending']]);
  registerSuggestionGate({
    status: (id) => status.get(id) ?? 'none',
    wait: (_id, signal) =>
      new Promise((resolve) => {
        settle = resolve;
        signal.addEventListener('abort', () => resolve('cancelled'));
      }),
  });
  useLibrary.setState({
    tracks: Object.fromEntries(
      ['a', 'b', 'sg'].map((id) => [
        id,
        {
          id,
          kind: 'song',
          locations: id === 'sg' ? {} : { device: true },
        } as object as LocalTrack,
      ]),
    ),
    order: [],
  });
  usePlayer.setState({ ...initial, shuffleCycles: {}, queue: [], contextInfo: null }, true);
  fake.failures = [];
  fake.error = null;
  usePlayer.getState().playTracks(['a', 'b'], 'a', { shuffle: false });
  await flush();
  h.toasts.length = 0;
  h.states.length = 0;
  fake.plays = 0;
});

describe('resume', () => {
  it('starts a paused song', () => {
    usePlayer.getState().pause();
    usePlayer.getState().resume();
    expect(fake.paused).toBe(false);
  });

  it('starts the audio even if the store says it is already playing', () => {
    fake.paused = true;
    usePlayer.setState({ isPlaying: true });
    usePlayer.getState().resume();
    expect(fake.plays).toBe(1);
    expect(fake.paused).toBe(false);
  });

  it('does nothing when it already sounds, so it is safe to repeat', () => {
    usePlayer.getState().resume();
    usePlayer.getState().resume();
    expect(fake.plays).toBe(0);
    expect(fake.paused).toBe(false);
  });

  it('does nothing when idle', () => {
    usePlayer.setState({ mode: 'idle' });
    fake.paused = true;
    usePlayer.getState().resume();
    expect(fake.plays).toBe(0);
  });

  it('reloads a broken source at the same second', async () => {
    fake.paused = true;
    rt.broken = true;
    usePlayer.setState({ position: 42 });
    usePlayer.getState().resume();
    await flush();
    expect(rt.pendingSeek).toBe(42);
    expect(fake.plays).toBe(1);
  });
});

describe('play() that fails', () => {
  it.each(['resume', 'togglePlay'] as const)(
    '%s reloads once at the same second and plays',
    async (action) => {
      usePlayer.getState().pause();
      fake.currentTime = 33;
      fake.failures = [failure('NotAllowedError')];
      usePlayer.getState()[action]();
      await flush();
      expect(fake.plays).toBe(2);
      expect(fake.paused).toBe(false);
      expect(rt.pendingSeek).toBe(33);
      expect(h.toasts).toEqual([]);
      expect(console.warn).toHaveBeenCalled();
    },
  );

  it('warns after the second failure and does not loop', async () => {
    usePlayer.getState().pause();
    fake.failures = [failure('NotAllowedError'), failure('NotAllowedError')];
    usePlayer.getState().resume();
    await flush();
    await flush();
    expect(fake.plays).toBe(2);
    expect(usePlayer.getState().isPlaying).toBe(false);
    expect(h.toasts).toEqual([t('toast.playbackError')]);
    expect(h.states.at(-1)).toBe('paused');
  });

  it('warns without reloading after an AbortError nobody caused', async () => {
    usePlayer.getState().pause();
    fake.failures = [failure('AbortError')];
    usePlayer.getState().resume();
    await flush();
    expect(fake.plays).toBe(1);
    expect(usePlayer.getState().isPlaying).toBe(false);
    expect(h.toasts).toEqual([t('toast.playbackError')]);
  });

  it('stays quiet after an AbortError while a cut is being watched', async () => {
    usePlayer.getState().pause();
    const watched = rt.cutWatched;
    rt.cutWatched = () => true;
    fake.failures = [failure('AbortError')];
    usePlayer.getState().resume();
    await flush();
    rt.cutWatched = watched;
    expect(h.toasts).toEqual([]);
  });

  it('does not reload if the user paused meanwhile', async () => {
    usePlayer.getState().pause();
    fake.failures = [failure('NotAllowedError')];
    usePlayer.getState().resume();
    usePlayer.getState().pause();
    await flush();
    expect(fake.plays).toBe(1);
  });
});

describe.each([
  ['broken', () => void (rt.broken = true)],
  ['missing', () => void ((audio as { src: string }).src = '')],
])('play() that fails with a %s source', (_name, spoil) => {
  const press = async (failures: Error[]) => {
    usePlayer.getState().pause();
    spoil();
    fake.failures = failures;
    usePlayer.getState().resume();
    await flush();
    await flush();
  };

  it('loads once more and plays', async () => {
    await press([failure('NotAllowedError')]);
    expect(fake.plays).toBe(2);
    expect(fake.paused).toBe(false);
    expect(h.toasts).toEqual([]);
  });

  it('warns after the second failure and does not loop', async () => {
    await press([failure('NotAllowedError'), failure('NotAllowedError')]);
    expect(fake.plays).toBe(2);
    expect(usePlayer.getState().isPlaying).toBe(false);
    expect(h.toasts).toEqual([t('toast.playbackError')]);
  });

  it('leaves it to the audio error event when there is one', async () => {
    fake.error = { code: 4 };
    await press([failure('NotSupportedError')]);
    expect(fake.plays).toBe(1);
    expect(h.toasts).toEqual([]);
  });
});

describe.each([
  ['the next song', async () => usePlayer.getState().next()],
  ['a new list', async () => usePlayer.getState().playTracks(['b', 'a'], 'b', { shuffle: false })],
  [
    'the song after a suggestion that could not be prepared',
    async () => {
      usePlayer.getState().setUpcoming(['sg', 'b'], ['sg']);
      usePlayer.getState().next();
      await flush();
      h.toasts.length = 0;
      status.set('sg', 'failed');
      settle('failed');
    },
  ],
])('automatic play of %s', (_name, act) => {
  const run = async (failures: Error[]) => {
    fake.failures = failures;
    await act();
    await flush();
    await flush();
    return h.toasts.filter((m) => m === t('toast.playbackError'));
  };

  it('loads once more after a failure', async () => {
    expect(await run([failure('NotSupportedError')])).toEqual([]);
    expect(fake.plays).toBe(2);
  });

  it('warns once after the second failure', async () => {
    const warnings = await run([failure('NotSupportedError'), failure('NotSupportedError')]);
    expect(warnings).toHaveLength(1);
    expect(fake.plays).toBe(2);
    expect(usePlayer.getState().isPlaying).toBe(false);
  });

  it('leaves a blocked autoplay for the user to tap: no reload, no warning', async () => {
    expect(await run([failure('NotAllowedError')])).toEqual([]);
    expect(fake.plays).toBe(1);
    expect(usePlayer.getState().isPlaying).toBe(false);
  });
});

describe('radio', () => {
  const station = {
    key: 'r1',
    name: 'Station',
    streamUrl: 'https://x/radio',
    favicon: '',
    hls: false,
    rbUuid: null,
    subtitle: '',
  };
  const tune = async () => {
    usePlayer.getState().playStation(station);
    await flush();
    fake.plays = 0;
  };
  /** What a stream error leaves behind: the element is not paused, but nothing sounds. */
  const breakStream = () => {
    fake.error = { code: 4 };
    usePlayer.setState({ isPlaying: false, buffering: false });
  };

  beforeEach(() => vi.stubGlobal('navigator', { onLine: true }));
  afterEach(() => vi.unstubAllGlobals());

  it.each(['resume', 'togglePlay'] as const)(
    '%s starts a failed station again at the first press',
    async (action) => {
      await tune();
      breakStream();
      usePlayer.getState()[action]();
      await flush();
      expect(fake.plays).toBe(1);
    },
  );

  it('does nothing when the station sounds', async () => {
    await tune();
    usePlayer.getState().resume();
    await flush();
    expect(fake.plays).toBe(0);
  });

  it.each(['resume', 'togglePlay'] as const)(
    '%s does not restart a station that is still loading',
    async (action) => {
      await tune();
      breakStream();
      fake.paused = true;
      usePlayer.getState().resume();
      const seq = rt.loadSeq;
      // One tap: a second one on the play button would mean "pause".
      usePlayer.getState()[action]();
      expect(rt.loadSeq).toBe(seq);
      await flush();
      expect(fake.plays).toBe(1);
    },
  );

  const connect = async (failures: Error[] = []) => {
    fake.failures = failures;
    usePlayer.getState().playStation(station);
    await flush();
    await flush();
  };

  it('connects once more when play() fails', async () => {
    await connect([failure('NotSupportedError')]);
    expect(fake.plays).toBe(1 + 1);
    expect(h.toasts).toEqual([]);
  });

  it('warns once when it fails twice', async () => {
    await connect([failure('NotSupportedError'), failure('NotSupportedError')]);
    expect(fake.plays).toBe(2);
    expect(h.toasts).toEqual([t('toast.playbackError')]);
    expect(usePlayer.getState().isPlaying).toBe(false);
    expect(h.states.at(-1)).toBe('paused');
  });

  it('neither reloads nor warns when autoplay is blocked', async () => {
    await connect([failure('NotAllowedError')]);
    expect(fake.plays).toBe(1);
    expect(h.toasts).toEqual([]);
    expect(usePlayer.getState().isPlaying).toBe(false);
  });

  it('plays if the last tap while connecting was play', async () => {
    await tune();
    usePlayer.getState().playStation(station);
    usePlayer.getState().pause();
    usePlayer.getState().resume();
    await flush();
    expect(fake.plays).toBe(1);
  });

  it.each([
    [1, 0],
    [2, 1],
  ])('the play button pressed %i times while connecting plays %i times', async (taps, plays) => {
    await tune();
    usePlayer.getState().playStation(station);
    fake.paused = true; // an HLS stream has been detached and the next one is not there yet
    for (let i = 0; i < taps; i++) usePlayer.getState().togglePlay();
    expect(usePlayer.getState().isPlaying).toBe(plays === 1);
    await flush();
    expect(fake.plays).toBe(plays);
  });

  it('stays silent if paused while loading', async () => {
    await tune();
    usePlayer.getState().pause();
    usePlayer.getState().resume();
    usePlayer.getState().pause();
    await flush();
    expect(fake.plays).toBe(0);
    expect(usePlayer.getState().isPlaying).toBe(false);
  });
});

describe('while a suggestion is being prepared', () => {
  const goToSuggestion = async () => {
    usePlayer.getState().setUpcoming(['sg', 'b'], ['sg']);
    usePlayer.getState().next();
    await flush();
  };
  const ready = async () => {
    h.downloaded.add('sg');
    status.set('sg', 'none');
    settle('ready');
    await flush();
  };

  it('keeps the notification on what the user wants', async () => {
    await goToSuggestion();
    expect(h.states.at(-1)).toBe('playing');
    fake.emit('pause');
    expect(h.states.at(-1)).toBe('playing');
    usePlayer.getState().pause();
    expect(h.states.at(-1)).toBe('paused');
    usePlayer.getState().resume();
    expect(h.states.at(-1)).toBe('playing');
  });

  it('plays when ready after the user pressed play in the notification', async () => {
    await goToSuggestion();
    usePlayer.getState().pause();
    usePlayer.getState().resume();
    usePlayer.getState().resume();
    fake.plays = 0;
    await ready();
    expect(usePlayer.getState().currentId).toBe('sg');
    expect(fake.plays).toBe(1);
    expect(fake.paused).toBe(false);
  });
});
