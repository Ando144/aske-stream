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
  player: { mode: 'idle', currentId: null as string | null, isPlaying: false },
  library: {
    order: [] as string[],
    tracks: {} as Record<string, unknown>,
    playlists: [] as unknown[],
  },
  lock: {
    pin: vi.fn(async () => undefined),
    unpin: vi.fn(async () => undefined),
    status: vi.fn(async () => ({ pin: 'pinned', lastChimedEndsAt: null })),
    scheduleChime: vi.fn(async () => ({ exact: true })),
    cancelChime: vi.fn(async () => undefined),
    chimeNow: vi.fn(async () => undefined),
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
  setAmbientLevel: vi.fn(async () => undefined),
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
      ...mocks.player,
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

import { memoryStudyRepo, setStudyRepo } from '../src/study/repo';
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

describe('useStudy', () => {
  let repo = memoryStudyRepo();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    mocks.prefs.clear();
    mocks.consent = 'on';
    mocks.volume = 0.8;
    mocks.muted = false;
    mocks.player = { mode: 'idle', currentId: null, isPlaying: false };
    mocks.resume.mockClear();
    // Like the real player: the new volume is what the next read returns.
    mocks.setVolume.mockImplementation((v: number) => {
      mocks.volume = v;
    });
    Object.values(mocks.lock).forEach((f) => f.mockClear());
    for (const f of [mocks.setVolume, mocks.pause, mocks.playTracks, mocks.toast]) f.mockClear();
    for (const f of Object.values(mocks.guard)) f.mockClear();
    useStudy.getState().setAllowedApps([]);
    repo = memoryStudyRepo();
    setStudyRepo(repo);
    addTracks(3);
    useStudy.setState({ phase: 'idle', session: null, lastResult: null });
  });

  afterEach(async () => {
    if (useStudy.getState().phase === 'running') {
      const done = useStudy.getState().giveUp();
      await vi.advanceTimersByTimeAsync(10_000);
      await done;
    }
    vi.useRealTimers();
  });

  it('does not start with an empty library and warns', async () => {
    addTracks(0);
    await useStudy.getState().start(25, { kind: 'library' });
    expect(useStudy.getState().phase).toBe('idle');
    expect(mocks.toast).toHaveBeenCalledWith('study.err.noMusic');
    expect(mocks.lock.pin).not.toHaveBeenCalled();
  });

  it('pins, schedules the chime, plays and saves the session', async () => {
    await useStudy.getState().start(25, { kind: 'library' });
    expect(mocks.lock.pin).toHaveBeenCalledTimes(1);
    expect(mocks.lock.scheduleChime).toHaveBeenCalledWith({ endsAt: NOW + 25 * MIN });
    expect(mocks.playTracks).toHaveBeenCalledTimes(1);
    expect(mocks.cancelSleep).toHaveBeenCalled();
    expect(mocks.prefs.get('study-session')).toMatchObject({ plannedMin: 25 });
    expect(useStudy.getState().phase).toBe('running');
  });

  it('fades the volume, chimes once at the end, restores and finishes', async () => {
    await useStudy.getState().start(5, { kind: 'library' });
    await vi.advanceTimersByTimeAsync(5 * MIN - 4000);
    expect(mocks.setVolume).toHaveBeenLastCalledWith(expect.closeTo(0.8 * 0.6, 1));
    await vi.advanceTimersByTimeAsync(4000 + 8000);
    expect(mocks.lock.chimeNow).toHaveBeenCalledTimes(1);
    expect(mocks.setVolume).toHaveBeenLastCalledWith(0.8);
    expect(mocks.pause).not.toHaveBeenCalled();
    expect(mocks.lock.unpin).toHaveBeenCalled();
    expect(useStudy.getState().phase).toBe('done');
    expect(await repo.listBetween(0, NOW * 2)).toMatchObject([{ completed: true, studiedMin: 5 }]);
  });

  it('giveUp saves an incomplete record with the minutes studied', async () => {
    await useStudy.getState().start(25, { kind: 'library' });
    await vi.advanceTimersByTimeAsync(7 * MIN + 5000);
    await useStudy.getState().giveUp();
    expect(mocks.lock.chimeNow).not.toHaveBeenCalled();
    expect(useStudy.getState().phase).toBe('idle');
    expect(useStudy.getState().lastResult).toEqual({ minutes: 7, completed: false });
    expect(await repo.listBetween(0, NOW * 2)).toMatchObject([{ completed: false, studiedMin: 7 }]);
  });

  it('saves nothing without consent', async () => {
    mocks.consent = 'off';
    await useStudy.getState().start(25, { kind: 'library' });
    await useStudy.getState().giveUp();
    expect(await repo.listBetween(0, NOW * 2)).toEqual([]);
  });

  it('restores a finished session as done, without a chime', async () => {
    mocks.prefs.set('study-session', {
      id: 'a',
      startedAt: NOW - 30 * MIN,
      endsAt: NOW - MIN,
      plannedMin: 29,
      source: { kind: 'library' },
    });
    restoreStudySession();
    await vi.advanceTimersByTimeAsync(10);
    expect(useStudy.getState().phase).toBe('done');
    expect(mocks.lock.chimeNow).not.toHaveBeenCalled();
    expect(mocks.lock.unpin).toHaveBeenCalled();
  });

  it('restores a running session', async () => {
    mocks.prefs.set('study-session', {
      id: 'b',
      startedAt: NOW - MIN,
      endsAt: NOW + 10 * MIN,
      plannedMin: 11,
      source: { kind: 'library' },
    });
    restoreStudySession();
    await vi.advanceTimersByTimeAsync(0);
    expect(useStudy.getState().phase).toBe('running');
    expect(mocks.lock.pin).toHaveBeenCalled();
    expect(mocks.lock.scheduleChime).toHaveBeenCalledWith({ endsAt: NOW + 10 * MIN });
  });

  const song = (isPlaying: boolean) => ({ mode: 'track', currentId: 't1', isPlaying });
  const playOpts = () => mocks.playTracks.mock.calls[0]![2];

  it('keeps what is playing without touching the list', async () => {
    mocks.player = song(true);
    await useStudy.getState().start(25, { kind: 'keep' });
    expect(mocks.playTracks).not.toHaveBeenCalled();
    expect(mocks.resume).not.toHaveBeenCalled();
    expect(useStudy.getState().session?.source).toEqual({ kind: 'keep' });
    expect(mocks.prefs.get('study-session')).toMatchObject({ source: { kind: 'keep' } });
  });

  it('resumes a paused song when keeping it', async () => {
    mocks.player = song(false);
    await useStudy.getState().start(25, { kind: 'keep' });
    expect(mocks.playTracks).not.toHaveBeenCalled();
    expect(mocks.resume).toHaveBeenCalledTimes(1);
  });

  it('keeps a radio station even with an empty library', async () => {
    addTracks(0);
    mocks.player = { mode: 'radio', currentId: null, isPlaying: true };
    await useStudy.getState().start(25, { kind: 'keep' });
    expect(useStudy.getState().phase).toBe('running');
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it('with nothing loaded, keep means the last chosen source', async () => {
    useStudy.setState({ lastChoice: { minutes: 25, source: { kind: 'calm' } } });
    await useStudy.getState().start(25, { kind: 'keep' });
    expect(useStudy.getState().session?.source).toEqual({ kind: 'calm' });
    expect(mocks.playTracks).toHaveBeenCalledTimes(1);
    expect(playOpts().keepCurrent).toBeFalsy();
  });

  it('chains another source after the song that plays', async () => {
    mocks.player = song(true);
    await useStudy.getState().start(25, { kind: 'library' });
    expect(playOpts().keepCurrent).toBe(true);
    expect(mocks.resume).not.toHaveBeenCalled();
  });

  it('chains after a paused song and resumes it', async () => {
    mocks.player = song(false);
    await useStudy.getState().start(25, { kind: 'library' });
    expect(playOpts().keepCurrent).toBe(true);
    expect(mocks.resume).toHaveBeenCalledTimes(1);
  });

  it('replaces a radio station with the chosen source', async () => {
    mocks.player = { mode: 'radio', currentId: null, isPlaying: true };
    await useStudy.getState().start(25, { kind: 'library' });
    expect(playOpts().keepCurrent).toBeFalsy();
  });

  it('does not remember keep as the last source', async () => {
    useStudy.setState({ lastChoice: { minutes: 25, source: { kind: 'calm' } } });
    mocks.player = song(true);
    await useStudy.getState().start(45, { kind: 'keep' });
    const expected = { minutes: 45, source: { kind: 'calm' } };
    expect(useStudy.getState().lastChoice).toEqual(expected);
    expect(mocks.prefs.get('study-last')).toEqual(expected);
  });

  it('changing the source mid session does not cut the song', async () => {
    mocks.player = song(true);
    await useStudy.getState().start(25, { kind: 'keep' });
    useStudy.getState().changeSource({ kind: 'library' });
    expect(playOpts().keepCurrent).toBe(true);
    expect(useStudy.getState().lastChoice.source).toEqual({ kind: 'library' });
  });

  it('changing to keep does not touch the player', async () => {
    await useStudy.getState().start(25, { kind: 'library' });
    mocks.playTracks.mockClear();
    mocks.player = song(false);
    useStudy.getState().changeSource({ kind: 'keep' });
    expect(mocks.playTracks).not.toHaveBeenCalled();
    expect(mocks.resume).not.toHaveBeenCalled();
    expect(useStudy.getState().lastChoice.source).toEqual({ kind: 'library' });
  });

  it('tells which playlist plays', async () => {
    mocks.library.playlists = [{ id: 'p1', trackIds: ['t0'] }];
    await useStudy.getState().start(25, { kind: 'playlist', id: 'p1' });
    expect(playOpts().context).toMatchObject({
      path: '/playlist/p1',
      cycleKey: 'study:playlist',
    });
    mocks.library.playlists = [];
  });
});
