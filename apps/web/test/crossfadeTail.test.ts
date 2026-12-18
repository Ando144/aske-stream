import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const shared = {
    listeners: [] as Array<() => void>,
    instances: [] as Array<Record<string, unknown>>,
    online: true,
    revoked: [] as string[],
    fade: [] as number[],
    seconds: 4,
  };
  class FakeAudio {
    src = '';
    currentTime = 0;
    duration = 30;
    volume = 1;
    muted = false;
    ended = false;
    error: unknown = null;
    playbackRate = 1;
    paused = true;
    preload = '';
    get currentSrc() {
      return this.src;
    }
    constructor() {
      shared.instances.push(this as unknown as Record<string, unknown>);
    }
    addEventListener(event: string, fn: () => void) {
      if (event === 'timeupdate' && shared.instances[0] === (this as unknown)) {
        shared.listeners.push(fn);
      }
    }
    pause() {
      this.paused = true;
    }
    play() {
      this.paused = false;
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
  currentNormGain: () => 1,
  userVolume: () => 1,
  setFadeGain: (g: number) => void h.fade.push(g),
}));

import { attachCrossfade, isCrossfadeHandoverPending } from '../src/player/crossfadeTail';
import { audio, rt } from '../src/player/runtime';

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

function timeupdate(at: number) {
  audio.currentTime = at;
  for (const fn of h.listeners) fn();
}

beforeEach(() => {
  vi.useFakeTimers();
  h.instances.length = 1; // keep the main element
  h.fade.length = 0;
  h.revoked.length = 0;
  advance.mockReset();
  podcast = false;
  Object.assign(state, { repeat: 'off', queue: ['b'], mode: 'track' });
  h.seconds = 4;
  Object.assign(rt, {
    loadedId: 'a',
    hls: null,
    objectUrl: 'blob:old',
    userPauseSeq: 0,
    loadSeq: 0,
  });
  audio.src = 'blob:old';
  h.listeners.length = 0;
  attachCrossfade({
    store: { getState: () => state } as never,
    isPodcast: () => podcast,
    advance,
  });
});
afterEach(() => vi.useRealTimers());

describe('crossfade tail', () => {
  it('does not start before the last N seconds, nor with 0 s', () => {
    timeupdate(10);
    h.seconds = 0;
    timeupdate(28);
    expect(advance).not.toHaveBeenCalled();
    expect(h.instances).toHaveLength(1);
  });

  it('does not start for podcasts, repeat one or without a next song', () => {
    podcast = true;
    timeupdate(27);
    podcast = false;
    state.repeat = 'one';
    timeupdate(27);
    state.repeat = 'off';
    state.queue = [];
    timeupdate(27);
    expect(advance).not.toHaveBeenCalled();
  });

  it('starts once, hands over the blob and revokes it at the end', () => {
    timeupdate(26);
    timeupdate(27);
    expect(advance).toHaveBeenCalledTimes(1);
    expect(rt.objectUrl).toBeNull();
    expect(h.instances).toHaveLength(2);
    vi.advanceTimersByTime(2000);
    expect(h.revoked).toEqual([]);
    vi.advanceTimersByTime(2500);
    expect(h.revoked).toEqual(['blob:old']);
    expect(h.fade.at(-1)).toBe(1);
  });

  it('stops the tail when the user pauses', () => {
    timeupdate(26);
    vi.advanceTimersByTime(500);
    rt.userPauseSeq++;
    vi.advanceTimersByTime(100);
    expect(h.revoked).toEqual(['blob:old']);
    expect(h.fade.at(-1)).toBe(1);
  });

  it('flags the old song as pending until the loaded one changes', () => {
    expect(isCrossfadeHandoverPending()).toBe(false);
    timeupdate(26);
    expect(isCrossfadeHandoverPending()).toBe(true);
    rt.loadedId = 'b';
    expect(isCrossfadeHandoverPending()).toBe(false);
    vi.advanceTimersByTime(5000);
    rt.loadedId = 'a';
    expect(isCrossfadeHandoverPending()).toBe(false);
  });

  it('keeps the tail muted state in sync with the main element', () => {
    timeupdate(26);
    const tail = h.instances[1] as { muted: boolean };
    expect(tail.muted).toBe(false);
    audio.muted = true;
    vi.advanceTimersByTime(100);
    expect(tail.muted).toBe(true);
    audio.muted = false;
  });
});
