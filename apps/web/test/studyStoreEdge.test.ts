import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prefs: new Map<string, unknown>(),
  volume: 0.8,
  muted: false,
  setVolume: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  togglePlay: vi.fn(),
  playTracks: vi.fn(),
  toast: vi.fn(),
  cancelSleep: vi.fn(),
  consent: 'on',
  library: {
    order: [] as string[],
    tracks: {} as Record<string, unknown>,
    playlists: [] as unknown[],
  },
  lock: {
    pin: vi.fn(async () => undefined),
    unpin: vi.fn(async () => undefined),
    status: vi.fn(async () => ({ pin: 'pinned', lastChimedEndsAt: null })),
    scheduleChime: vi.fn(async (_o: unknown) => ({ exact: true })),
    cancelChime: vi.fn(async () => undefined),
    chimeNow: vi.fn(async (_o: unknown) => undefined),
    setPortrait: vi.fn(async (_o: unknown) => undefined),
  },
  guard: {
    start: vi.fn(async (_o: unknown) => undefined),
    stop: vi.fn(async () => undefined),
    status: vi.fn(async () => ({ active: true, stoppedBy: null })),
    ack: vi.fn(async () => undefined),
    addListener: vi.fn(async () => ({ remove: async () => undefined })),
  },
  native: true,
  setAmbientLevel: vi.fn(async (_id: string, _level: number) => undefined),
  stopAllAmbient: vi.fn(),
}));

vi.mock('../src/stores/player', () => ({
  usePlayer: {
    getState: () => ({
      volume: mocks.volume,
      muted: mocks.muted,
      setVolume: mocks.setVolume,
      pause: mocks.pause,
      resume: mocks.resume,
      togglePlay: mocks.togglePlay,
      playTracks: mocks.playTracks,
    }),
  },
}));
vi.mock('../src/stores/library', () => ({ useLibrary: { getState: () => mocks.library } }));
vi.mock('../src/stores/sleepTimer', () => ({
  useSleepTimer: { getState: () => ({ cancel: mocks.cancelSleep }) },
}));
vi.mock('../src/stores/stats', () => ({
  useStats: { getState: () => ({ consent: mocks.consent }) },
  recapVisible: (c: string) => c === 'on' || c === 'legacy',
}));
vi.mock('../src/stores/ui', () => ({ toast: mocks.toast }));
vi.mock('../src/i18n', () => ({
  t: (key: string) => key,
  useI18n: { getState: () => ({ language: 'en' }) },
}));
vi.mock('../src/lib/storage', () => ({
  loadValue: (key: string, fallback: unknown) => mocks.prefs.get(key) ?? fallback,
  savePref: (key: string, value: unknown) => mocks.prefs.set(key, value),
}));
vi.mock('../src/native/studyLock', () => ({ StudyLock: mocks.lock }));
vi.mock('../src/native/studyGuard', () => ({ StudyGuard: mocks.guard }));
vi.mock('../src/native/platform', () => ({
  get isNative() {
    return mocks.native;
  },
}));
vi.mock('../src/study/ambient', () => ({
  setAmbientLevel: mocks.setAmbientLevel,
  stopAllAmbient: mocks.stopAllAmbient,
}));

import { memoryStudyRepo, setStudyRepo, type StudyRepo } from '../src/study/repo';
import { restoreStudySession, useStudy } from '../src/stores/study';

const NOW = 1_000_000;
const MIN = 60_000;

function addTracks(count: number) {
  const order = Array.from({ length: count }, (_, i) => `t${i}`);
  mocks.library.order = order;
  mocks.library.tracks = Object.fromEntries(
    order.map((id) => [
      id,
      { id, title: id, artist: 'x', album: 'y', durationMs: 180_000, kind: 'music' },
    ]),
  );
}

function saved(over: Record<string, unknown> = {}) {
  return {
    id: 's1',
    startedAt: NOW - 10 * MIN,
    endsAt: NOW + 10 * MIN,
    plannedMin: 20,
    source: { kind: 'library' },
    ...over,
  };
}

describe('useStudy edge cases', () => {
  let repo: StudyRepo = memoryStudyRepo();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    mocks.prefs.clear();
    mocks.consent = 'on';
    mocks.volume = 0.8;
    mocks.muted = false;
    // Like the real player: the new volume is what the next read returns.
    mocks.setVolume.mockImplementation((v: number) => {
      mocks.volume = v;
    });
    for (const f of Object.values(mocks.lock)) f.mockClear();
    for (const f of [mocks.setVolume, mocks.pause, mocks.playTracks, mocks.toast]) f.mockClear();
    mocks.setAmbientLevel.mockClear();
    mocks.stopAllAmbient.mockClear();
    for (const f of Object.values(mocks.guard)) f.mockClear();
    useStudy.getState().setAllowedApps([]);
    repo = memoryStudyRepo();
    setStudyRepo(repo);
    addTracks(3);
    useStudy.setState({ phase: 'idle', session: null, lastResult: null, ambient: {} });
  });

  afterEach(async () => {
    if (useStudy.getState().phase === 'running') {
      const done = useStudy.getState().giveUp();
      await vi.advanceTimersByTimeAsync(10_000);
      await done;
    }
    vi.useRealTimers();
  });

  describe('restore after a restart', () => {
    it('ignores corrupt saved data and stays idle', () => {
      mocks.prefs.set('study-session', { id: 'x', startedAt: 'now' });
      restoreStudySession();
      expect(useStudy.getState().phase).toBe('idle');
      expect(mocks.lock.pin).not.toHaveBeenCalled();
    });

    it('does nothing when nothing was saved', () => {
      restoreStudySession();
      expect(useStudy.getState().phase).toBe('idle');
      expect(mocks.lock.unpin).not.toHaveBeenCalled();
    });

    it('ended session without consent: shows done, saves nothing and still unpins', async () => {
      mocks.consent = 'off';
      mocks.prefs.set('study-session', saved({ startedAt: NOW - 30 * MIN, endsAt: NOW - MIN }));
      restoreStudySession();
      await vi.advanceTimersByTimeAsync(10);
      expect(useStudy.getState().phase).toBe('done');
      expect(await repo.listBetween(0, NOW * 2)).toEqual([]);
      expect(mocks.lock.unpin).toHaveBeenCalled();
      expect(mocks.prefs.get('study-session')).toBeNull();
    });

    it('ended session with consent: saves a completed record capped at the planned time', async () => {
      mocks.prefs.set(
        'study-session',
        saved({ startedAt: NOW - 600 * MIN, endsAt: NOW - 580 * MIN, plannedMin: 20 }),
      );
      restoreStudySession();
      await vi.advanceTimersByTimeAsync(10);
      const [record] = await repo.listBetween(-1e9, NOW * 2);
      expect(record).toMatchObject({ completed: true, studiedMin: 20, endedAt: NOW - 580 * MIN });
      expect(useStudy.getState().lastResult).toEqual({ minutes: 20, completed: true });
    });

    it('ended session still unpins when the repo fails', async () => {
      setStudyRepo({
        put: async () => {
          throw new Error('disk full');
        },
        listBetween: async () => [],
        clear: async () => undefined,
      });
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mocks.prefs.set('study-session', saved({ startedAt: NOW - 30 * MIN, endsAt: NOW - MIN }));
      restoreStudySession();
      await vi.advanceTimersByTimeAsync(10);
      expect(mocks.toast).toHaveBeenCalledWith('study.err.save');
      expect(mocks.lock.unpin).toHaveBeenCalled();
      vi.restoreAllMocks();
    });

    it('resumed session re-applies the saved ambient levels and finishes on time', async () => {
      useStudy.setState({ ambient: { brown: 0.5 } });
      mocks.prefs.set('study-session', saved({ endsAt: NOW + 2000, plannedMin: 11 }));
      restoreStudySession();
      expect(mocks.setAmbientLevel).toHaveBeenCalledWith('brown', 0.5);
      await vi.advanceTimersByTimeAsync(2000 + 8000);
      expect(useStudy.getState().phase).toBe('done');
      expect(mocks.lock.chimeNow).toHaveBeenCalledTimes(1);
    });

    it('resuming twice does not duplicate the end of session', async () => {
      mocks.prefs.set('study-session', saved({ endsAt: NOW + 2000, plannedMin: 11 }));
      restoreStudySession();
      restoreStudySession();
      await vi.advanceTimersByTimeAsync(2000 + 8000);
      expect(mocks.lock.chimeNow).toHaveBeenCalledTimes(1);
      expect(await repo.listBetween(0, NOW * 2)).toHaveLength(1);
    });
  });

  describe('end of session', () => {
    it('without stats consent still chimes, unpins and finishes, saving nothing', async () => {
      mocks.consent = 'off';
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000);
      expect(mocks.lock.chimeNow).toHaveBeenCalledTimes(1);
      expect(mocks.lock.unpin).toHaveBeenCalled();
      expect(useStudy.getState().phase).toBe('done');
      expect(await repo.listBetween(0, NOW * 2)).toEqual([]);
    });

    it('a second giveUp while the chime plays does not chime or save twice', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 100);
      await useStudy.getState().giveUp();
      await vi.advanceTimersByTimeAsync(8000);
      expect(mocks.lock.chimeNow).toHaveBeenCalledTimes(1);
      expect(await repo.listBetween(0, NOW * 2)).toHaveLength(1);
      expect(useStudy.getState().phase).toBe('done');
    });

    it('still finishes when the native chime fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mocks.lock.chimeNow.mockRejectedValueOnce(new Error('no audio'));
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000);
      expect(useStudy.getState().phase).toBe('done');
      expect(mocks.pause).not.toHaveBeenCalled();
      vi.restoreAllMocks();
    });

    it('a late tick (app was suspended) records at most the planned minutes', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      vi.setSystemTime(NOW + 60 * MIN);
      await vi.advanceTimersByTimeAsync(1000 + 8000);
      const [record] = await repo.listBetween(0, NOW * 2);
      expect(record).toMatchObject({ studiedMin: 5, endedAt: NOW + 5 * MIN, completed: true });
    });

    it('giveUp in the fade restores the original volume and stops the ambient sound', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN - 4000);
      await useStudy.getState().giveUp();
      expect(mocks.setVolume).toHaveBeenLastCalledWith(0.8);
      expect(mocks.stopAllAmbient).toHaveBeenCalled();
    });

    it('giveUp when idle does nothing', async () => {
      await useStudy.getState().giveUp();
      expect(mocks.lock.unpin).not.toHaveBeenCalled();
      expect(mocks.toast).not.toHaveBeenCalled();
    });
  });

  describe('the music goes on', () => {
    const playbackCalls = () =>
      [mocks.pause, mocks.resume, mocks.togglePlay].flatMap((f) => f.mock.calls);

    it('never pauses or starts the player, finishing or giving up', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000);
      useStudy.getState().dismissDone();
      await useStudy.getState().start(5, { kind: 'library' });
      await useStudy.getState().giveUp();
      expect(playbackCalls()).toEqual([]);
      expect(mocks.volume).toBe(0.8);
    });

    it('stops the ambient sound when the chime starts, not after it', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN);
      expect(mocks.stopAllAmbient).toHaveBeenCalled();
      expect(mocks.stopAllAmbient.mock.invocationCallOrder[0]).toBeLessThan(
        mocks.lock.chimeNow.mock.invocationCallOrder[0]!,
      );
      expect(mocks.lock.unpin).not.toHaveBeenCalled();
    });

    it('brings the volume back in six steps over about 1.2 s', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 6600);
      mocks.setVolume.mockClear();
      await vi.advanceTimersByTimeAsync(600);
      expect(mocks.setVolume).toHaveBeenCalledTimes(3);
      expect(mocks.prefs.get('study-base-volume')).toBe(0.8);
      await vi.advanceTimersByTimeAsync(600);
      expect(mocks.setVolume).toHaveBeenCalledTimes(6);
      expect(mocks.setVolume).toHaveBeenLastCalledWith(0.8);
      expect(mocks.prefs.get('study-base-volume')).toBeNull();
      expect(useStudy.getState().phase).toBe('done');
    });

    it('a page that wakes an hour late neither ducks nor waits', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      vi.setSystemTime(NOW + 65 * MIN);
      await vi.advanceTimersByTimeAsync(1000);
      expect(useStudy.getState().phase).toBe('done');
      expect(mocks.setVolume).not.toHaveBeenCalled();
      expect(mocks.lock.unpin).toHaveBeenCalled();
    });

    it('waits only what is left of the chime', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      vi.setSystemTime(NOW + 5 * MIN + 4000);
      await vi.advanceTimersByTimeAsync(1000);
      expect(useStudy.getState().phase).toBe('running');
      await vi.advanceTimersByTimeAsync(1600 + 1200);
      expect(useStudy.getState().phase).toBe('done');
    });

    it('does not touch the volume of a muted player', async () => {
      mocks.muted = true;
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000);
      expect(useStudy.getState().phase).toBe('done');
      expect(mocks.setVolume).not.toHaveBeenCalled();
    });

    it('muting during the fade keeps the saved volume for later', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN - 4000);
      mocks.muted = true;
      mocks.setVolume.mockClear();
      await useStudy.getState().giveUp();
      expect(mocks.setVolume).not.toHaveBeenCalled();
      expect(mocks.prefs.get('study-base-volume')).toBe(0.8);
      mocks.muted = false;
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000);
      expect(mocks.volume).toBe(0.8);
      expect(mocks.prefs.get('study-base-volume')).toBeNull();
    });

    it.each([
      ['during the fade', 5 * MIN - 4000],
      ['during the chime', 5 * MIN + 2000],
      ['while the volume comes back', 5 * MIN + 7000],
    ])('a volume chosen by the user %s wins', async (_when, at) => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(at);
      mocks.volume = 0.55;
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000 - at);
      expect(useStudy.getState().phase).toBe('done');
      expect(mocks.volume).toBe(0.55);
      expect(mocks.prefs.get('study-base-volume') ?? null).toBeNull();
    });

    it('releases the lock even when stopping the ambient sound fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mocks.stopAllAmbient.mockImplementationOnce(() => {
        throw new Error('boom');
      });
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000);
      expect(mocks.lock.unpin).toHaveBeenCalled();
      expect(useStudy.getState().phase).toBe('done');
      vi.restoreAllMocks();
    });

    it('releases the lock even when giving the volume back fails', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN - 4000);
      mocks.setVolume.mockImplementationOnce(() => {
        throw new Error('boom');
      });
      await expect(useStudy.getState().giveUp()).rejects.toThrow('boom');
      expect(mocks.lock.unpin).toHaveBeenCalled();
    });

    it('releases the lock even when saving the record fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      setStudyRepo({
        put: async () => {
          throw new Error('disk full');
        },
        listBetween: async () => [],
        clear: async () => undefined,
      });
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000);
      expect(mocks.lock.unpin).toHaveBeenCalled();
      expect(useStudy.getState().phase).toBe('done');
      vi.restoreAllMocks();
    });

    it('a resumed session schedules the chime again', () => {
      mocks.prefs.set('study-session', saved());
      restoreStudySession();
      expect(mocks.lock.scheduleChime).toHaveBeenCalledWith({ endsAt: NOW + 10 * MIN });
    });
  });

  describe('robustness', () => {
    it('unpins even when cancelling the chime fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mocks.lock.cancelChime.mockRejectedValueOnce(new Error('alarm gone'));
      await useStudy.getState().start(5, { kind: 'library' });
      await useStudy.getState().giveUp();
      expect(mocks.lock.unpin).toHaveBeenCalled();
      vi.restoreAllMocks();
    });

    it('a second giveUp works after an error inside finish', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      await useStudy.getState().start(5, { kind: 'library' });
      mocks.stopAllAmbient.mockImplementationOnce(() => {
        throw new Error('boom');
      });
      await useStudy
        .getState()
        .giveUp()
        .catch(() => undefined);
      await useStudy.getState().giveUp();
      expect(useStudy.getState().phase).toBe('idle');
      expect(useStudy.getState().session).toBeNull();
      vi.restoreAllMocks();
    });
  });

  describe('saved volume', () => {
    it('restores the volume of a killed session that no longer exists', () => {
      mocks.prefs.set('study-base-volume', 0.6);
      restoreStudySession();
      expect(mocks.setVolume).toHaveBeenCalledWith(0.6);
      expect(mocks.prefs.get('study-base-volume')).toBeNull();
    });

    it('does not restore it at once when the session resumes', () => {
      mocks.prefs.set('study-base-volume', 0.6);
      mocks.prefs.set('study-session', saved());
      restoreStudySession();
      expect(mocks.setVolume).not.toHaveBeenCalled();
    });

    it('saves the base volume while fading and clears it when done', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN - 4000);
      expect(mocks.prefs.get('study-base-volume')).toBe(0.8);
      await useStudy.getState().giveUp();
      expect(mocks.prefs.get('study-base-volume')).toBeNull();
    });
  });

  describe('start', () => {
    it('a second start while running is ignored', async () => {
      await useStudy.getState().start(25, { kind: 'library' });
      await useStudy.getState().start(45, { kind: 'calm' });
      expect(mocks.playTracks).toHaveBeenCalledTimes(1);
      expect(useStudy.getState().session?.plannedMin).toBe(25);
    });

    it('clamps absurd minutes and remembers the choice', async () => {
      await useStudy.getState().start(100000, { kind: 'library' });
      expect(useStudy.getState().session?.plannedMin).toBe(240);
      expect(mocks.prefs.get('study-last')).toEqual({ minutes: 240, source: { kind: 'library' } });
    });

    it('can start again after a finished session was dismissed', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000);
      useStudy.getState().dismissDone();
      expect(useStudy.getState().phase).toBe('idle');
      await useStudy.getState().start(5, { kind: 'library' });
      expect(useStudy.getState().phase).toBe('running');
      expect(useStudy.getState().lastResult).toBeNull();
    });

    it('giveUp while start is still scheduling the chime must not pin afterwards', async () => {
      let release: () => void = () => undefined;
      mocks.lock.scheduleChime.mockImplementationOnce(
        () => new Promise((resolve) => (release = () => resolve({ exact: true }))),
      );
      const starting = useStudy.getState().start(5, { kind: 'library' });
      await useStudy.getState().giveUp();
      release();
      await starting;
      const unpinOrder = mocks.lock.unpin.mock.invocationCallOrder.at(-1) ?? 0;
      const pinOrder = mocks.lock.pin.mock.invocationCallOrder.at(-1) ?? 0;
      expect(pinOrder).toBeLessThan(unpinOrder);
    });
  });

  describe('changeSource during a session', () => {
    it('switches queue and persists the new source without touching the end time', async () => {
      await useStudy.getState().start(25, { kind: 'library' });
      const endsAt = useStudy.getState().session!.endsAt;
      useStudy.getState().changeSource({ kind: 'calm' });
      const { session, lastChoice } = useStudy.getState();
      expect(session).toMatchObject({ endsAt, source: { kind: 'calm' } });
      expect(lastChoice).toEqual({ minutes: 25, source: { kind: 'calm' } });
      expect(mocks.playTracks).toHaveBeenCalledTimes(2);
      expect(mocks.prefs.get('study-session')).toMatchObject({ source: { kind: 'calm' } });
      expect(useStudy.getState().fellBack).toBe(true);
    });

    it('with no playable tracks keeps the current source and warns', async () => {
      await useStudy.getState().start(25, { kind: 'library' });
      addTracks(0);
      useStudy.getState().changeSource({ kind: 'calm' });
      expect(mocks.toast).toHaveBeenCalledWith('study.err.noMusic');
      expect(useStudy.getState().session?.source).toEqual({ kind: 'library' });
      expect(mocks.playTracks).toHaveBeenCalledTimes(1);
    });

    it('is ignored when there is no session', () => {
      useStudy.getState().changeSource({ kind: 'calm' });
      expect(mocks.playTracks).not.toHaveBeenCalled();
    });

    it('a restored session can change source and is saved with it', () => {
      mocks.prefs.set('study-session', saved());
      restoreStudySession();
      useStudy.getState().changeSource({ kind: 'calm' });
      expect(mocks.prefs.get('study-session')).toMatchObject({
        id: 's1',
        source: { kind: 'calm' },
      });
    });
  });

  describe('lock mode', () => {
    const chat = { id: 'com.chat', label: 'Chat' };
    const released = () => {
      expect(mocks.guard.stop).toHaveBeenCalled();
      expect(mocks.lock.unpin).toHaveBeenCalled();
      expect(mocks.lock.setPortrait).toHaveBeenLastCalledWith({ on: false });
    };

    it('without apps pins and never starts the guard', async () => {
      await useStudy.getState().start(25, { kind: 'library' });
      expect(mocks.lock.pin).toHaveBeenCalled();
      expect(mocks.guard.start).not.toHaveBeenCalled();
      expect(useStudy.getState().session?.lock).toBe('pin');
    });

    it('with apps starts the guard and never pins', async () => {
      useStudy.getState().setAllowedApps([chat]);
      await useStudy.getState().start(25, { kind: 'library' });
      expect(mocks.guard.start).toHaveBeenCalledWith(
        expect.objectContaining({ allowed: ['com.chat'] }),
      );
      expect(mocks.lock.pin).not.toHaveBeenCalled();
      expect(useStudy.getState().lock).toBe('on');
      expect(mocks.prefs.get('study-session')).toMatchObject({ lock: 'guard' });
      expect(mocks.prefs.get('study-allowed-apps')).toEqual([chat]);
    });

    it('can be told to pin although apps are chosen', async () => {
      useStudy.getState().setAllowedApps([chat]);
      await useStudy.getState().start(25, { kind: 'library' }, 'pin');
      expect(mocks.lock.pin).toHaveBeenCalled();
      expect(mocks.guard.start).not.toHaveBeenCalled();
    });

    it('releases everything on completing and on giving up', async () => {
      await useStudy.getState().start(5, { kind: 'library' });
      await vi.advanceTimersByTimeAsync(5 * MIN + 8000);
      released();
      expect(useStudy.getState().lock).toBe('off');
      useStudy.getState().dismissDone();
      mocks.guard.stop.mockClear();
      await useStudy.getState().start(5, { kind: 'library' });
      await useStudy.getState().giveUp();
      released();
    });

    it('releases everything when a finished session is restored', async () => {
      mocks.prefs.set('study-session', saved({ startedAt: NOW - 30 * MIN, endsAt: NOW - MIN }));
      restoreStudySession();
      await vi.advanceTimersByTimeAsync(10);
      released();
    });

    it('reads a session saved without a lock as pinned', async () => {
      mocks.prefs.set('study-session', saved());
      restoreStudySession();
      await vi.advanceTimersByTimeAsync(0);
      expect(useStudy.getState().session?.lock).toBe('pin');
      expect(mocks.lock.pin).toHaveBeenCalled();
    });

    it('resumes a guarded session with the guard', async () => {
      useStudy.getState().setAllowedApps([chat]);
      mocks.prefs.set('study-session', saved({ lock: 'guard' }));
      restoreStudySession();
      await vi.advanceTimersByTimeAsync(0);
      expect(mocks.guard.start).toHaveBeenCalled();
      expect(mocks.lock.pin).not.toHaveBeenCalled();
    });

    it('with nothing saved stops a leftover guard, only in the app', () => {
      mocks.native = false;
      restoreStudySession();
      expect(mocks.guard.stop).not.toHaveBeenCalled();
      mocks.native = true;
      restoreStudySession();
      expect(mocks.guard.stop).toHaveBeenCalledTimes(1);
    });

    it('repin leaves the session pinned and stops the guard', async () => {
      useStudy.getState().setAllowedApps([chat]);
      await useStudy.getState().start(25, { kind: 'library' });
      await useStudy.getState().repin();
      expect(useStudy.getState().session?.lock).toBe('pin');
      expect(mocks.prefs.get('study-session')).toMatchObject({ lock: 'pin' });
      expect(mocks.guard.stop).toHaveBeenCalled();
      expect(mocks.lock.pin).toHaveBeenCalled();
    });

    it('discards saved apps without a valid id or label', async () => {
      mocks.prefs.set('study-allowed-apps', [chat, { id: '' }, null, { id: 'a', label: 3 }]);
      vi.resetModules();
      const fresh = await import('../src/stores/study');
      expect(fresh.useStudy.getState().allowedApps).toEqual([chat]);
    });
  });

  describe('ambient levels', () => {
    it('persists and applies a level', () => {
      useStudy.getState().setAmbient('rain', 0.4);
      expect(mocks.prefs.get('study-ambient')).toEqual({ rain: 0.4 });
      expect(mocks.setAmbientLevel).toHaveBeenCalledWith('rain', 0.4);
    });

    it('a failing ambient sound does not break the session', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mocks.setAmbientLevel.mockRejectedValueOnce(new Error('blocked'));
      useStudy.getState().setAmbient('brown', 0.3);
      await vi.advanceTimersByTimeAsync(10);
      expect(useStudy.getState().ambient).toEqual({ brown: 0.3 });
      vi.restoreAllMocks();
    });
  });
});
