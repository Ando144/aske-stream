import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlayerSample } from '../src/stats/listen';
import { memoryTasteRepo } from '../src/taste/repo';
import { createTasteTracker, type TasteSong } from '../src/taste/tracker';
import type { TasteEvent } from '../src/taste/types';

const app = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    listeners,
    player: {
      mode: 'track',
      currentId: null as string | null,
      isPlaying: true,
      position: 0,
      duration: 100,
    },
    track: { title: 'Song', artist: 'Band', durationMs: 100_000, kind: 'song' },
  };
});

vi.mock('../src/stores/player', () => ({
  usePlayer: {
    getState: () => app.player,
    subscribe: (fn: () => void) => {
      app.listeners.add(fn);
      return () => app.listeners.delete(fn);
    },
  },
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/lib/trackLookup', () => ({ findTrack: () => app.track }));

const SONG: TasteSong = { title: 'Song', artist: 'Band', durationSec: 100 };

function setup(info: TasteSong | null = SONG) {
  const repo = memoryTasteRepo();
  const state = { enabled: true };
  let n = 0;
  const tracker = createTasteTracker({
    repo,
    isEnabled: () => state.enabled,
    lookup: () => info,
    newId: () => `id${++n}`,
  });
  let now = 1_000_000;
  function sample(trackId: string | null, position: number, durationSec = 100): PlayerSample {
    now += 1000;
    return { trackId, isPlaying: true, position, durationSec, now };
  }
  /** Plays `seconds` of `trackId` from `from`, one sample per second. */
  function play(trackId: string, seconds: number, from = 0) {
    for (let i = 0; i <= seconds; i++) tracker.onSample(sample(trackId, from + i));
  }
  const stop = () => tracker.onSample(sample(null, 0));
  const saved = async (): Promise<TasteEvent[]> => repo.list();
  return { tracker, state, sample, play, stop, saved };
}

describe('taste tracker', () => {
  it('saves nothing without permission, nor when it is switched off mid-song', async () => {
    const off = setup();
    off.state.enabled = false;
    off.play('a', 100);
    off.stop();
    expect(await off.saved()).toEqual([]);

    const mid = setup();
    mid.play('a', 50);
    mid.state.enabled = false;
    mid.play('a', 40, 51);
    mid.stop();
    mid.tracker.flush();
    expect(await mid.saved()).toEqual([]);
  });

  it('saves the share heard when the listen closes, not before', async () => {
    const { play, stop, saved } = setup();
    play('sg-a', 50);
    expect(await saved()).toEqual([]);
    stop();
    expect(await saved()).toMatchObject([
      {
        kind: 'listen',
        trackId: 'sg-a',
        title: 'Song',
        artist: 'Band',
        suggested: true,
        ratio: 0.5,
      },
    ]);
  });

  it('records an early skip', async () => {
    const { play, stop, saved } = setup();
    play('a', 10);
    stop();
    expect(await saved()).toMatchObject([{ ratio: 0.1, suggested: false }]);
  });

  it('ignores listens under 3 seconds or of unknown duration', async () => {
    const short = setup();
    short.play('a', 2);
    short.stop();
    expect(await short.saved()).toEqual([]);

    const unknown = setup({ ...SONG, durationSec: 0 });
    for (let i = 0; i <= 10; i++) unknown.tracker.onSample(unknown.sample('a', i, 0));
    unknown.stop();
    expect(await unknown.saved()).toEqual([]);
  });

  it('ignores podcasts and unknown songs', async () => {
    const { play, stop, saved } = setup(null);
    play('a', 50);
    stop();
    expect(await saved()).toEqual([]);
  });

  it('saves nothing when the app closes at 30 %', async () => {
    const { tracker, play, saved } = setup();
    play('a', 30);
    tracker.flush();
    expect(await saved()).toEqual([]);
  });

  it('saves on close from 80 % and overwrites it when the listen ends', async () => {
    const { tracker, play, stop, saved } = setup();
    play('a', 85);
    tracker.flush();
    expect(await saved()).toMatchObject([{ id: 'id1', ratio: 0.85 }]);
    play('a', 10, 86);
    stop();
    expect(await saved()).toMatchObject([{ id: 'id1', ratio: 0.96 }]);
  });

  it('saves two listens when a song repeats', async () => {
    const { play, stop, saved } = setup();
    play('a', 99);
    play('a', 99);
    stop();
    expect(await saved()).toHaveLength(2);
  });

  it('does not take finishing a resumed song for a skip', async () => {
    const { tracker, sample, play, stop, saved } = setup();
    // Loading shows position 0 before jumping to where it was left.
    tracker.onSample({ ...sample('a', 0), isPlaying: false });
    play('a', 5, 95);
    stop();
    expect(await saved()).toEqual([]);
  });

  it('does not take seeking to the end for a skip', async () => {
    const { tracker, sample, play, stop, saved } = setup();
    play('a', 5);
    tracker.onSample(sample('a', 90));
    stop();
    expect(await saved()).toEqual([]);
  });
});

describe('startTasteTracker', () => {
  const DAY = 86_400_000;

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
    app.listeners.clear();
  });

  async function start(consent: 'on' | 'off' | 'unset', repo = memoryTasteRepo()) {
    const hide: (() => void)[] = [];
    vi.stubGlobal('window', {
      addEventListener: (_: string, fn: () => void) => hide.push(fn),
      removeEventListener: () => {},
    });
    const { useTaste, setTasteRepo } = await import('../src/stores/taste');
    const wired = await import('../src/taste/tracker');
    const old = { kind: 'keep' as const, trackId: 'o', title: 'O', artist: 'O', ratio: 1 };
    await repo.put({ ...old, id: 'old', suggested: false, at: Date.now() - 181 * DAY });
    setTasteRepo(repo);
    useTaste.setState({ consent });
    const stop = wired.startTasteTracker();
    const emit = (patch: Partial<typeof app.player>) => {
      Object.assign(app.player, patch);
      app.listeners.forEach((fn) => fn());
    };
    return { repo, stop, emit, hide, useTaste };
  }

  it('records what the player plays and purges what is older than 180 days', async () => {
    const { repo, stop, emit, hide } = await start('on');
    for (let i = 0; i <= 90; i++) emit({ mode: 'track', currentId: 'a', position: i });
    hide.forEach((fn) => fn());
    emit({ mode: 'radio' });
    expect(await repo.list()).toMatchObject([{ trackId: 'a', ratio: 0.9 }]);
    stop();
    expect(app.listeners.size).toBe(0);
  });

  it('neither records nor purges before the question is answered', async () => {
    const { repo, emit } = await start('unset');
    for (let i = 0; i <= 90; i++) emit({ mode: 'track', currentId: 'b', position: i });
    emit({ currentId: null });
    expect((await repo.list()).map((e) => e.id)).toEqual(['old']);
  });

  it('deletes on start what a failed delete left behind when the answer was "no"', async () => {
    const { repo, emit } = await start('off');
    for (let i = 0; i <= 90; i++) emit({ mode: 'track', currentId: 'b', position: i });
    emit({ currentId: null });
    expect(await repo.list()).toEqual([]);
  });

  it('only logs when that delete fails too', async () => {
    const broken = memoryTasteRepo();
    broken.clear = () => Promise.reject(new Error('boom'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await start('off', broken);
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    const { toast } = await import('../src/stores/ui');
    expect(toast).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  /** Plays song `id` from `from` to `to`, then "Start over" is pressed. */
  async function clearAt(id: string, from: number, to: number) {
    const app = await start('on');
    for (let i = from; i <= to; i++) app.emit({ mode: 'track', currentId: id, position: i });
    await app.useTaste.getState().clear();
    const play = (a: number, b: number) => {
      for (let i = a; i <= b; i++) app.emit({ position: i });
    };
    const finish = async () => {
      app.emit({ currentId: null });
      return app.repo.list();
    };
    return { play, finish };
  }

  it('forgets the open listen on "Start over"', async () => {
    const { finish } = await clearAt('c', 0, 50);
    expect(await finish()).toEqual([]);
  });

  it('counts the playing song again only from that moment', async () => {
    const { play, finish } = await clearAt('d', 0, 50);
    play(51, 99);
    expect(await finish()).toMatchObject([{ trackId: 'd', ratio: 0.49 }]);
  });

  it('does not take the bit left after "Start over" for a skip', async () => {
    const end = await clearAt('e', 0, 90);
    end.play(91, 99);
    expect(await end.finish()).toEqual([]);

    const middle = await clearAt('f', 0, 15);
    middle.play(16, 30);
    expect((await middle.finish()).filter((e) => e.trackId === 'f')).toEqual([]);
  });

  it('still records a real skip right after "Start over"', async () => {
    const { play, finish } = await clearAt('g', 0, 2);
    play(3, 10);
    expect(await finish()).toMatchObject([{ trackId: 'g', ratio: 0.08 }]);
  });
});
