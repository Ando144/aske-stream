import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  borrowPlayer,
  CLIP_FROM,
  createStoryMusic,
  FADE_MS,
  musicCandidates,
  type BorrowedPlayer,
  type ClipElement,
  type PlayerSnapshot,
} from '../src/stories/music';

/** A player that, like the real one, can also be told what to play from outside. */
function fakePlayer(initial: PlayerSnapshot) {
  let state = initial;
  const listeners = new Set<(s: PlayerSnapshot, prev: PlayerSnapshot) => void>();
  const set = (next: PlayerSnapshot) => {
    const prev = state;
    state = next;
    listeners.forEach((listener) => listener(state, prev));
  };
  const pause = vi.fn(() => set({ ...state, isPlaying: false, buffering: false }));
  const resume = vi.fn(() => set({ ...state, isPlaying: true }));
  const player: BorrowedPlayer = {
    getState: () => ({ ...state, pause, resume }),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return { player, pause, resume, set, listeners };
}

describe('borrowPlayer', () => {
  const borrow = (initial: Partial<PlayerSnapshot>, inJam = false) => {
    const fake = fakePlayer({ mode: 'track', isPlaying: false, buffering: false, ...initial });
    const taken = vi.fn();
    const release = borrowPlayer(fake.player, inJam, taken);
    return { ...fake, taken, release };
  };

  it('pauses a song and carries on when leaving', () => {
    const t = borrow({ isPlaying: true });
    expect(t.pause).toHaveBeenCalledOnce();
    t.release();
    expect(t.resume).toHaveBeenCalledOnce();
    expect(t.listeners.size).toBe(0);
  });

  it('leaves a paused song paused', () => {
    const t = borrow({});
    t.release();
    expect(t.resume).not.toHaveBeenCalled();
  });

  it('brings back a station, even one still connecting', () => {
    const t = borrow({ mode: 'radio', buffering: true });
    expect(t.pause).toHaveBeenCalledOnce();
    t.release();
    expect(t.resume).toHaveBeenCalledOnce();
  });

  it('does nothing afterwards when nothing was on', () => {
    const t = borrow({ mode: 'idle' });
    t.release();
    expect(t.resume).not.toHaveBeenCalled();
  });

  it('does not touch the player during a Jam', () => {
    const t = borrow({ isPlaying: true }, true);
    t.release();
    expect(t.pause).not.toHaveBeenCalled();
    expect(t.resume).not.toHaveBeenCalled();
  });

  it('gives way to what is put on from outside', () => {
    const t = borrow({ isPlaying: true });
    t.set({ mode: 'track', isPlaying: true, buffering: false });
    expect(t.taken).toHaveBeenCalledOnce();
    t.set({ mode: 'track', isPlaying: false, buffering: false });
    t.release();
    expect(t.resume).not.toHaveBeenCalled();
  });
});

describe('musicCandidates', () => {
  const songs = ['cloud', 'saved', 'gone', 'unknown', 'saved'].map((title) => ({
    title,
    artist: 'a',
  }));
  const deps = {
    find: (s: { title: string }) => (s.title === 'unknown' ? null : { id: s.title }),
    saved: (id: string) => id === 'saved',
    playable: (id: string) => id !== 'gone',
  };

  it('puts the saved songs first and leaves out what cannot sound', () => {
    expect(musicCandidates(songs, { ...deps, dataSaver: false })).toEqual(['saved', 'cloud']);
  });

  it('only takes saved songs with data saver', () => {
    expect(musicCandidates(songs, { ...deps, dataSaver: true })).toEqual(['saved']);
  });
});

function fakeElement() {
  const element = {
    src: '',
    volume: 1,
    muted: false,
    loop: false,
    currentTime: 0,
    duration: 200,
    paused: true,
    onloadedmetadata: null as (() => void) | null,
    play: vi.fn(async () => {
      element.paused = false;
      element.onloadedmetadata?.();
    }),
    pause: vi.fn(() => {
      element.paused = true;
    }),
    removeAttribute: vi.fn(() => {
      element.src = '';
    }),
    load: vi.fn(),
  };
  return element;
}

describe('createStoryMusic', () => {
  const songs = [{ title: 'one', artist: 'a' }];
  let element: ReturnType<typeof fakeElement>;
  const make = (source: (id: string) => Promise<string | null>, ids = ['1']) =>
    createStoryMusic({
      element: element as unknown as ClipElement,
      candidates: () => ids,
      source,
      volume: () => 0.8,
    });
  const settle = () => vi.advanceTimersByTimeAsync(FADE_MS * 3);

  beforeEach(() => {
    vi.useFakeTimers();
    element = fakeElement();
  });
  afterEach(() => vi.useRealTimers());

  it('plays a piece of the song, fading in up to the volume of the user', async () => {
    const music = make(async () => 'song.mp3');
    music.play(songs);
    await vi.advanceTimersByTimeAsync(FADE_MS / 2);
    expect(element.volume).toBeGreaterThan(0);
    expect(element.volume).toBeLessThan(0.8);
    await settle();
    expect(element.volume).toBeCloseTo(0.8);
    expect(element.currentTime).toBeCloseTo(200 * CLIP_FROM);
  });

  it('tries the next song when one cannot sound, and stays silent if none can', async () => {
    const source = vi.fn(async (id: string) => (id === '2' ? 'two.mp3' : null));
    make(source, ['1', '2']).play(songs);
    await settle();
    expect(element.src).toBe('two.mp3');
    element = fakeElement();
    make(async () => null).play(songs);
    await settle();
    expect(element.play).not.toHaveBeenCalled();
  });

  it('does not restart the song that is already playing', async () => {
    const music = make(async () => 'song.mp3');
    music.play(songs);
    await settle();
    music.play(songs);
    await settle();
    expect(element.play).toHaveBeenCalledOnce();
  });

  it('plays nothing when stopped while the song is still loading', async () => {
    let arrive: (url: string) => void = () => undefined;
    const music = make(() => new Promise<string>((resolve) => (arrive = resolve)));
    music.play(songs);
    await settle();
    music.stop();
    arrive('late.mp3');
    await settle();
    expect(element.play).not.toHaveBeenCalled();
    music.play(songs);
    await settle();
    expect(element.play).not.toHaveBeenCalled();
  });

  it('waits while paused, also for a song that arrives late', async () => {
    const music = make(async () => 'song.mp3');
    music.setPaused(true);
    music.play(songs);
    await settle();
    expect(element.play).not.toHaveBeenCalled();
    music.setPaused(false);
    await settle();
    expect(element.paused).toBe(false);
    expect(element.volume).toBeCloseTo(0.8);
  });

  it('can be muted', () => {
    make(async () => null).setMuted(true);
    expect(element.muted).toBe(true);
  });
});
