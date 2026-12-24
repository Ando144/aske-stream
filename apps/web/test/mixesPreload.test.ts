import { describe, expect, it, vi } from 'vitest';
import { isComplete, missingIds, withFailures, type AudioOf } from '../src/mixes/cycle';
import { createPreloader, type PreloadBlock, type PreloadDeps } from '../src/mixes/preload';
import type { NextMix } from '../src/mixes/types';
import type { WaitOutcome } from '../src/similar/wait';

const MIN = 60_000;

/** A song is pending until it downloads; `outcomes` says what happens to the ones that do not. */
function setup(ids: string[], outcomes: Record<string, WaitOutcome> = {}) {
  const left = [...ids];
  const state = {
    now: 0,
    block: null as PreloadBlock | null,
    doubts: {} as Record<string, number>,
  };
  const download = vi.fn(async (id: string): Promise<WaitOutcome> => {
    const outcome = outcomes[id] ?? 'ready';
    if (outcome === 'ready') left.splice(left.indexOf(id), 1);
    return outcome;
  });
  const deps: PreloadDeps = {
    pending: () => left,
    blocked: async () => state.block,
    download,
    onSettled: vi.fn(),
    onFailed: vi.fn(),
    doubts: () => state.doubts,
    setDoubts: (doubts) => {
      state.doubts = doubts;
    },
    now: () => state.now,
  };
  const asked = () => download.mock.calls.map(([id]) => id);
  const failed = () => vi.mocked(deps.onFailed).mock.calls.map(([list]) => [...list]);
  return { run: createPreloader(deps), deps, download, state, left, outcomes, asked, failed };
}

describe('createPreloader', () => {
  it('downloads every pending song in order, one report each', async () => {
    const { run, deps, asked, failed } = setup(['a', 'b', 'c']);
    expect(await run()).toBe('done');
    expect(asked()).toEqual(['a', 'b', 'c']);
    expect(deps.onSettled).toHaveBeenNthCalledWith(1, 'a', true);
    expect(deps.onSettled).toHaveBeenCalledTimes(3);
    expect(failed()).toEqual([]);
  });

  it.each(['off', 'offline', 'wifi', 'space', 'power'] as const)(
    'downloads nothing when blocked by %s',
    async (block) => {
      const { run, state, download } = setup(['a']);
      state.block = block;
      expect(await run()).toBe(block);
      expect(download).not.toHaveBeenCalled();
    },
  );

  it('is done, not blocked, when nothing is pending', async () => {
    const { run, state } = setup([]);
    state.block = 'wifi';
    expect(await run()).toBe('done');
  });

  it('checks again before each song', async () => {
    const { run, state, download } = setup(['a', 'b']);
    download.mockImplementation(async () => {
      state.block = 'wifi';
      return 'ready';
    });
    expect(await run()).toBe('wifi');
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('never runs two loops at once', async () => {
    const { run, asked } = setup(['a', 'b']);
    await Promise.all([run(), run()]);
    expect(asked()).toEqual(['a', 'b']);
  });

  it('does not repeat a song within 10 minutes', async () => {
    const { run, state, asked, failed } = setup(['a'], { a: 'failed' });
    await run();
    state.now = 10 * MIN - 1;
    await run();
    expect(asked()).toEqual(['a']);
    state.now = 10 * MIN;
    await run();
    expect(asked()).toEqual(['a', 'a']);
  });

  it('counts a lone failure with nothing arriving only an hour after the first one', async () => {
    const { run, state, failed } = setup(['a'], { a: 'failed' });
    for (let minute = 0; minute < 60; minute += 10) {
      state.now = minute * MIN;
      await run();
    }
    expect(failed()).toEqual([]);
    state.now = 60 * MIN;
    await run();
    expect(failed()).toEqual([['a']]);
  });

  it('remembers the doubt after the app is closed', async () => {
    const { deps, state, failed } = setup(['a'], { a: 'failed' });
    await createPreloader(deps)();
    expect(state.doubts).toEqual({ a: 0 });
    state.now = 60 * MIN;
    await createPreloader(deps)();
    expect(failed()).toEqual([['a']]);
  });

  it('forgets the doubts as soon as a song arrives', async () => {
    const { run, state } = setup(['a']);
    state.doubts = { z: 0 };
    await run();
    expect(state.doubts).toEqual({});
  });

  it('starts counting again from a time in the future (the clock was changed)', async () => {
    const { deps, state, failed, asked } = setup(['a'], { a: 'failed' });
    state.doubts = { a: 1000 * MIN };
    await createPreloader(deps)();
    expect(asked()).toEqual(['a']);
    expect(state.doubts).toEqual({ a: 0 });
    state.now = 60 * MIN;
    await createPreloader(deps)();
    expect(failed()).toEqual([['a']]);
  });

  it('leaves the doubted songs for last after the app is closed', async () => {
    const { run, state, asked } = setup(['a', 'b']);
    state.doubts = { a: 0 };
    state.now = 10 * MIN;
    await run();
    expect(asked()).toEqual(['b', 'a']);
  });

  it('counts at once a failure left over after other songs arrived', async () => {
    const { run, failed } = setup(['a', 'b'], { b: 'failed' });
    await run();
    expect(failed()).toEqual([['b']]);
  });

  it('counts the earlier failures as soon as a song arrives', async () => {
    const { run, deps, failed } = setup(['a', 'b', 'c'], { a: 'failed', b: 'failed' });
    vi.mocked(deps.onSettled).mockImplementation((id) => {
      if (id === 'c') expect(failed()).toEqual([]);
    });
    await run();
    expect(failed()).toEqual([['a', 'b']]);
  });

  it('starts with the untried songs after a broken run', async () => {
    const { run, state, asked } = setup(['a', 'b', 'c', 'd'], {
      a: 'failed',
      b: 'failed',
      c: 'failed',
    });
    await run();
    state.now = 30 * MIN;
    await run();
    expect(asked().slice(3, 5)).toEqual(['d', 'a']);
  });

  it('counts nobody after three failures in a row, and waits 30 minutes', async () => {
    const all = { a: 'failed', b: 'failed', c: 'failed' } as const;
    const { run, state, asked, failed } = setup(['a', 'b', 'c', 'd'], { ...all });
    expect(await run()).toBe('broken');
    expect(asked()).toEqual(['a', 'b', 'c']);
    state.now = 30 * MIN - 1;
    expect(await run()).toBe('broken');
    expect(asked()).toHaveLength(3);
    expect(failed()).toEqual([]);
    state.now = 30 * MIN;
    await run();
    expect(asked().length).toBeGreaterThan(3);
  });

  it('does not count a cancelled download', async () => {
    const { run, asked, failed } = setup(['a', 'b'], { a: 'cancelled' });
    expect(await run()).toBe('done');
    expect(asked()).toEqual(['a', 'b']);
    expect(failed()).toEqual([]);
  });

  it('stops on a timeout', async () => {
    const { run, asked } = setup(['a', 'b'], { a: 'timeout' });
    expect(await run()).toBe('done');
    expect(asked()).toEqual(['a']);
  });

  it.each(['wifi', 'off'] as const)(
    'does not count a failure caused by a %s block, nor make that song wait',
    async (block) => {
      const { run, state, download, asked, failed } = setup(['a']);
      download.mockImplementationOnce(async () => {
        state.block = block;
        return 'failed';
      });
      expect(await run()).toBe(block);
      expect(failed()).toEqual([]);
      state.block = null;
      await run();
      expect(asked()).toEqual(['a', 'a']);
    },
  );

  it('asks again at once for a song cancelled by a block', async () => {
    const { run, state, download, asked } = setup(['a']);
    download.mockImplementationOnce(async () => {
      state.block = 'wifi';
      return 'cancelled';
    });
    expect(await run()).toBe('wifi');
    state.block = null;
    await run();
    expect(asked()).toEqual(['a', 'a']);
  });

  it('does not count a failure without network, nor make that song wait', async () => {
    const { run, state, download, asked, failed } = setup(['a']);
    download.mockImplementationOnce(async () => {
      state.block = 'offline';
      return 'failed';
    });
    expect(await run()).toBe('offline');
    expect(failed()).toEqual([]);
    state.block = null;
    await run();
    expect(asked()).toEqual(['a', 'a']);
  });
});

/** The real preloader and `withFailures`, run every 10 minutes as the app would. */
function simulate(
  size: number,
  fails: (id: string, minute: number) => boolean,
  { every = 10, reopen = false } = {},
) {
  const ids = Array.from({ length: size }, (_, i) => `s${i}`);
  let mix: NextMix = { kind: 'daily', key: 'k', builtAt: 0, ids, newIds: [], fails: {} };
  const ready = new Set<string>();
  const audio: AudioOf = (id) => (ready.has(id) ? 'ready' : 'missing');
  let now = 0;
  let doubts: Record<string, number> = {};
  const deps: PreloadDeps = {
    pending: () => missingIds(mix, audio),
    blocked: async () => null,
    download: async (id) => {
      if (fails(id, now / MIN)) return 'failed';
      ready.add(id);
      return 'ready';
    },
    onSettled: () => {},
    onFailed: (failed) => {
      mix = withFailures(mix, failed);
    },
    doubts: () => doubts,
    setDoubts: (next) => {
      doubts = next;
    },
    now: () => now,
  };
  let run = createPreloader(deps);
  return async (hours: number) => {
    for (let pass = 0; pass < (hours * 60) / every; pass++) {
      if (reopen) run = createPreloader(deps);
      await run();
      now += every * MIN;
    }
    return { ids: mix.ids, complete: isComplete(mix, audio), all: ids };
  };
}

describe('several runs over a mix', () => {
  it.each<[string, number[]]>([
    ['3 bad songs in a row at the start', [0, 1, 2]],
    ['3 bad songs in a row at the end', [27, 28, 29]],
    ['3 bad songs spread out', [4, 13, 22]],
    ['5 bad songs', [0, 1, 9, 17, 29]],
    ['a single bad song', [7]],
  ])('ends complete with %s', async (_name, bad) => {
    const broken = new Set(bad.map((i) => `s${i}`));
    const result = await simulate(30, (id) => broken.has(id))(12);
    expect(result.complete).toBe(true);
    expect(result.ids).toEqual(result.all.filter((id) => !broken.has(id)));
  });

  it.each([1, 2, 3, 5, 30])(
    'drops no good song when YouTube is down for an hour (%i pending)',
    async (size) => {
      const result = await simulate(size, (_id, minute) => minute <= 60)(6);
      expect(result.ids).toEqual(result.all);
      expect(result.ids.length === size).toBe(true);
    },
  );

  it.each<[string, number[]]>([
    ['a single bad song', [7]],
    ['3 bad songs in a row at the start', [0, 1, 2]],
    ['5 bad songs', [0, 1, 9, 17, 29]],
  ])('ends complete with %s, closing the app every 20 minutes', async (_name, bad) => {
    const broken = new Set(bad.map((i) => `s${i}`));
    const app = { every: 20, reopen: true };
    // A limit, not only an end: bad songs back in front would let one song through per opening.
    const result = await simulate(30, (id) => broken.has(id), app)(4);
    expect(result.complete).toBe(true);
    expect(result.ids).toEqual(result.all.filter((id) => !broken.has(id)));
  });

  it('does not let an old doubt count against a song once YouTube has worked again', async () => {
    const down = (minute: number) => minute < 30 || (minute >= 120 && minute < 180);
    const result = await simulate(30, (_id, minute) => down(minute))(8);
    expect(result.ids).toEqual(result.all);
  });
});
