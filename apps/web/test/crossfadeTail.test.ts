import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const shared = {
    instances: [] as FakeAudio[],
    revoked: [] as string[],
    /** Main element volume: user volume × the last fade gain. */
    gain: 1,
    gains: [] as number[],
    user: 1,
    online: true,
    seconds: 4,
    /** Time between play() and the position moving. */
    playDelayMs: 0,
    rejectPlay: false,
  };
  class FakeAudio {
    src = '';
    currentTime = 0;
    duration = 30;
    volume = 1;
    muted = false;
    ended = false;
    seeking = false;
    error: unknown = null;
    playbackRate = 1;
    paused = true;
    preload = '';
    readyState = 0;
    delay = 0;
    listeners: Record<string, Array<() => void>> = {};
    get currentSrc() {
      return this.src;
    }
    constructor() {
      shared.instances.push(this);
    }
    addEventListener(event: string, fn: () => void) {
      (this.listeners[event] ??= []).push(fn);
    }
    emit(event: string) {
      for (const fn of this.listeners[event] ?? []) fn();
    }
    pause() {
      this.paused = true;
    }
    play() {
      if (shared.rejectPlay) return Promise.reject(new Error('NotAllowedError'));
      this.paused = false;
      this.delay = shared.playDelayMs;
      return Promise.resolve();
    }
    removeAttribute() {
      this.src = '';
    }
    load() {}
  }
  (globalThis as Record<string, unknown>).Audio = FakeAudio;
  (globalThis as Record<string, unknown>).URL = Object.assign(URL, {
    revokeObjectURL: (u: string) => void shared.revoked.push(u),
  });
  return shared;
});

vi.mock('../src/stores/connectivity', () => ({ canUseNetwork: () => h.online }));
vi.mock('../src/stores/prefs', () => ({
  usePrefs: { getState: () => ({ crossfadeSeconds: h.seconds }) },
}));
vi.mock('../src/player/gain', () => ({
  userVolume: () => h.user,
  setFadeGain: (g: number) => {
    h.gain = g;
    h.gains.push(g);
  },
}));

import { attachCrossfade, isCrossfadeHandoverPending } from '../src/player/crossfadeTail';
import { audio, rt } from '../src/player/runtime';

const main = audio as unknown as (typeof h.instances)[number];
const state = {
  mode: 'track',
  currentId: 'a',
  repeat: 'off',
  queue: ['b'],
  context: ['a'],
  index: 0,
};
const advance = vi.fn();
let podcast = false;

const STEP_MS = 10;
const tails = () => h.instances.slice(1);
const tail = () => h.instances.at(-1)!;
const tailReleased = () => tails().every((t) => t.paused && t.src === '');

function playStep(el: (typeof h.instances)[number]) {
  if (el.paused) return;
  if (el.delay > 0) {
    el.delay -= STEP_MS;
    return;
  }
  el.currentTime += (STEP_MS / 1000) * el.playbackRate;
  if (el.currentTime >= el.duration) {
    el.currentTime = el.duration;
    el.ended = true;
    el.paused = true;
  }
}

let clock = 0;

/** Plays both elements and the timers for `ms`; `each` runs after every step. */
function run(ms: number, each?: () => void) {
  for (let t = 0; t < ms; t += STEP_MS) {
    for (const el of h.instances) {
      if (el !== main && el.readyState === 0 && el.src) {
        el.readyState = 4;
        el.emit('loadedmetadata');
      }
      playStep(el);
    }
    clock += STEP_MS;
    if (clock % 250 === 0 && !main.paused) main.emit('timeupdate');
    vi.advanceTimersByTime(STEP_MS);
    each?.();
  }
}

/** Runs until `done` or fails after `limit` ms. */
function runUntil(done: () => boolean, limit = 15000) {
  for (let t = 0; t < limit && !done(); t += STEP_MS) run(STEP_MS);
  expect(done()).toBe(true);
}

function seek(at: number) {
  main.currentTime = at;
  main.emit('timeupdate');
}

beforeEach(() => {
  vi.useFakeTimers();
  clock = 0;
  h.instances.length = 1; // keep the main element
  h.revoked.length = 0;
  h.gains.length = 0;
  Object.assign(h, { gain: 1, user: 1, online: true, seconds: 4 });
  Object.assign(h, { playDelayMs: 0, rejectPlay: false });
  advance.mockReset();
  podcast = false;
  Object.assign(state, { currentId: 'a', repeat: 'off', queue: ['b'], mode: 'track' });
  Object.assign(rt, {
    loadedId: 'a',
    hls: null,
    objectUrl: 'blob:old',
    userPauseSeq: 0,
    loadSeq: 0,
  });
  Object.assign(main, {
    src: 'blob:old',
    currentTime: 18,
    duration: 30,
    paused: false,
    ended: false,
    seeking: false,
    muted: false,
    listeners: {},
  });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  attachCrossfade({
    store: { getState: () => state } as never,
    isPodcast: () => podcast,
    advance,
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('crossfade: preparing the second player', () => {
  it('keeps the main player up while the second one takes 400 ms to start', () => {
    h.playDelayMs = 400;
    runUntil(() => tails().length === 1 && !tail().paused);
    run(350);
    expect(h.gain).toBe(1);
    expect(advance).not.toHaveBeenCalled();
  });

  it('prepares it silent, ahead of the fade, on the same source', () => {
    runUntil(() => tails().length === 1);
    expect(30 - main.currentTime).toBeGreaterThan(9);
    expect(tail()).toMatchObject({ src: 'blob:old', preload: 'auto' });
    // Exactly 0 would put the song out of step once it becomes audible.
    expect(tail().volume).toBeGreaterThan(0);
    expect(tail().volume).toBeLessThanOrEqual(0.001);
    run(100);
    expect(tail().currentTime).toBeCloseTo(30 - 4 - 0.12 - 1.5, 1);
    expect(tail().paused).toBe(true);
    expect(rt.objectUrl).toBe('blob:old');
  });

  it.each([
    ['never starts', () => (h.playDelayMs = 1e9)],
    ['is rejected', () => (h.rejectPlay = true)],
  ])('lets the song end normally when the second player %s', (_name, arrange) => {
    arrange();
    run(13000);
    expect(main.ended).toBe(true);
    expect(h.gains).toEqual([]);
    expect(advance).not.toHaveBeenCalled();
    expect(h.revoked).toEqual([]);
    expect(rt.objectUrl).toBe('blob:old');
    expect(tails()).toHaveLength(1);
    expect(tailReleased()).toBe(true);
    expect(isCrossfadeHandoverPending()).toBe(false);
  });

  it.each([
    ['skips', () => void (rt.loadSeq += 1)],
    ['changes song', () => void (rt.loadedId = 'b')],
    ['pauses', () => void (rt.userPauseSeq += 1)],
    ['loses the audio to another app', () => void (main.paused = true)],
    ['rewinds', () => seek(5)],
    ['repeats one', () => void (state.repeat = 'one')],
    ['empties what comes next', () => void (state.queue = [])],
    ['turns the setting off', () => void (h.seconds = 0)],
    ['gets another source', () => void (main.src = 'blob:other')],
  ])('drops it untouched when the user %s', (_name, act) => {
    h.playDelayMs = 1e9;
    runUntil(() => tails().length === 1 && !tail().paused);
    act();
    run(100);
    expect(tailReleased()).toBe(true);
    expect(h.gains).toEqual([]);
    expect(h.revoked).toEqual([]);
    expect(advance).not.toHaveBeenCalled();
    expect(rt.objectUrl).toBe('blob:old');
  });

  it('also mixes short songs, where the fade is a third of the length', () => {
    // 10.008 − (10.008 − 3.336) is slightly more than 3.336 in floating point.
    main.duration = 10.008;
    seek(2);
    runUntil(() => advance.mock.calls.length === 1);
  });

  it('can mix again after a rewind', () => {
    runUntil(() => tails().length === 1 && !tail().paused);
    seek(5);
    run(100);
    seek(20);
    runUntil(() => advance.mock.calls.length === 1);
    expect(tails()).toHaveLength(2);
    expect(tails()[0]).toMatchObject({ paused: true, src: '' });
  });

  it('does not prepare while the cursor is already on a song still loading', () => {
    state.currentId = 'b';
    seek(27);
    expect(tails()).toHaveLength(0);
  });

  it('does not start with 0 s, podcasts, repeat one or without a next song', () => {
    h.seconds = 0;
    run(1000);
    seek(27);
    h.seconds = 4;
    podcast = true;
    seek(27);
    podcast = false;
    state.repeat = 'one';
    seek(27);
    state.repeat = 'off';
    state.queue = [];
    seek(27);
    expect(tails()).toHaveLength(0);
  });
});

describe('crossfade: handover', () => {
  it.each([0, 100, 400, 900, 2500])('swaps aligned after a %i ms start', (delay) => {
    h.playDelayMs = delay;
    runUntil(() => h.gains.length > 0);
    expect(Math.abs(tail().currentTime - main.currentTime)).toBeLessThanOrEqual(0.031);
    runUntil(() => advance.mock.calls.length === 1);
  });

  it('keeps the sum of both volumes at the user volume', () => {
    h.user = 0.6;
    const sums: number[] = [];
    runUntil(() => h.gains.length > 0);
    const sample = () => {
      if (!advance.mock.calls.length) sums.push(tail().volume + h.user * h.gain);
    };
    sample();
    run(300, sample);
    expect(sums.length).toBeGreaterThan(5);
    expect(Math.min(...sums)).toBeGreaterThanOrEqual(0.6 * 0.95);
    expect(Math.max(...sums)).toBeLessThanOrEqual(0.6 * 1.05);
    expect(advance).toHaveBeenCalledTimes(1);
    expect(h.gains.length).toBeGreaterThan(2);
  });

  it('advances once, hands over the blob and revokes it once at the end', () => {
    runUntil(() => advance.mock.calls.length === 1);
    expect(rt.objectUrl).toBeNull();
    expect(tail().volume).toBeGreaterThan(0.9);
    run(2000);
    expect(h.revoked).toEqual([]);
    run(3000);
    expect(advance).toHaveBeenCalledTimes(1);
    expect(h.revoked).toEqual(['blob:old']);
    expect(h.gain).toBe(1);
    expect(tails()).toHaveLength(1);
    expect(tailReleased()).toBe(true);
  });

  it('makes a shorter fade when the second player is ready late', () => {
    h.playDelayMs = 3500;
    runUntil(() => advance.mock.calls.length === 1);
    const left = 30 - main.currentTime;
    expect(left).toBeLessThan(3.5);
    runUntil(() => h.revoked.length === 1, left * 1000 + 100);
  });

  it('mixes with the shortest setting', () => {
    h.seconds = 1;
    runUntil(() => advance.mock.calls.length === 1);
  });

  it('gives the main player its volume back when paused halfway', () => {
    runUntil(() => h.gains.length > 0);
    rt.userPauseSeq++;
    main.paused = true;
    run(100);
    expect(h.gain).toBe(1);
    expect(advance).not.toHaveBeenCalled();
    expect(h.revoked).toEqual([]);
    expect(rt.objectUrl).toBe('blob:old');
    expect(tailReleased()).toBe(true);
    expect(isCrossfadeHandoverPending()).toBe(false);
  });
});

describe('crossfade: fading', () => {
  it.each([
    ['the user pauses', () => void (rt.userPauseSeq += 1)],
    ['another song is loaded', () => void (rt.loadSeq += 1)],
    ['another app cuts the second player', () => tail().pause()],
  ])('ends when %s', (_name, act) => {
    runUntil(() => advance.mock.calls.length === 1);
    run(200);
    act();
    run(100);
    expect(h.revoked).toEqual(['blob:old']);
    expect(h.gain).toBe(1);
    expect(tailReleased()).toBe(true);
  });

  it('keeps the old song pending until the loaded one changes', () => {
    runUntil(() => tails().length === 1);
    expect(isCrossfadeHandoverPending()).toBe(false);
    runUntil(() => h.gains.length > 0);
    expect(isCrossfadeHandoverPending()).toBe(true);
    // The next song is slow to load: the fade is over and the old one is still there.
    run(6000);
    expect(isCrossfadeHandoverPending()).toBe(true);
    rt.loadedId = 'b';
    expect(isCrossfadeHandoverPending()).toBe(false);
    rt.loadedId = 'a';
    expect(isCrossfadeHandoverPending()).toBe(false);
  });

  it('forgets the pending song when the same one is loaded again', () => {
    runUntil(() => advance.mock.calls.length === 1);
    main.emit('emptied');
    expect(isCrossfadeHandoverPending()).toBe(false);
  });

  it('applies mute and volume to the second player', () => {
    runUntil(() => tails().length === 1);
    main.muted = true;
    run(100);
    expect(tail().muted).toBe(true);
    runUntil(() => advance.mock.calls.length === 1);
    main.muted = false;
    h.user = 0.5;
    run(100);
    expect(tail().muted).toBe(false);
    expect(tail().volume).toBeLessThanOrEqual(0.5);
  });
});
