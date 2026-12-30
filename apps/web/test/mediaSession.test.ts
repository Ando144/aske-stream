import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.Audio = class {
    preload = '';
  };
  return {
    handlers: new Map<string, () => void>(),
    metadata: [] as { artwork: { src: string }[] }[],
    track: undefined as unknown,
  };
});

vi.mock('../src/native/mediaControls', () => ({
  mediaControls: {
    setActionHandler: (action: string, fn: () => void) => void h.handlers.set(action, fn),
    setPlaybackState() {},
    setPositionState() {},
    setMetadata: (m: { artwork: { src: string }[] }) => void h.metadata.push(m),
  },
}));
vi.mock('../src/native/platform', () => ({ isNative: false }));
vi.mock('../src/storage/media', () => ({
  resolveCoverDataUrl: async () => 'data:cover',
}));
vi.mock('../src/lib/trackLookup', () => ({ findTrack: () => h.track }));

import { createMediaSession } from '../src/player/mediaSession';
import { rt } from '../src/player/runtime';

const player = { mode: 'track', isPlaying: true, resume: vi.fn(), togglePlay: vi.fn() };
const element = { paused: true, error: null };
const retry = vi.fn();

const press = () => h.handlers.get('play')!();

beforeEach(() => {
  vi.clearAllMocks();
  rt.broken = false;
  element.paused = true;
  const session = createMediaSession(element as unknown as HTMLAudioElement, () => player as never);
  session.setRetryHandler(retry);
  session.setStalled(true);
});

describe('notification play', () => {
  it('always asks to sound, even if the store says it is playing', () => {
    press();
    expect(player.resume).toHaveBeenCalledTimes(1);
    expect(retry).not.toHaveBeenCalled();
  });

  it('retries at once when stalled and not paused', () => {
    element.paused = false;
    press();
    expect(retry).toHaveBeenCalledTimes(1);
    expect(player.resume).not.toHaveBeenCalled();
  });

  it('reloads a broken source instead of retrying', () => {
    element.paused = false;
    rt.broken = true;
    press();
    expect(player.resume).toHaveBeenCalledTimes(1);
    expect(retry).not.toHaveBeenCalled();
  });
});

describe('notification cover', () => {
  it('shows it for a suggestion that resolves to its saved copy', async () => {
    h.track = { id: 's1', title: 'T', artist: 'A', album: '', hasCover: true };
    const current = { mode: 'track', currentId: 'sg-x' };
    createMediaSession(
      element as unknown as HTMLAudioElement,
      () => current as never,
    ).updateMediaSession();
    await Promise.resolve();
    await Promise.resolve();
    expect(h.metadata.at(-1)!.artwork[0]!.src).toBe('data:cover');
    h.track = undefined;
  });
});
