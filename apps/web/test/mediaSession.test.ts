import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.Audio = class {
    preload = '';
  };
  return { handlers: new Map<string, () => void>() };
});

vi.mock('../src/native/mediaControls', () => ({
  mediaControls: {
    setActionHandler: (action: string, fn: () => void) => void h.handlers.set(action, fn),
    setPlaybackState() {},
    setPositionState() {},
    setMetadata() {},
  },
}));
vi.mock('../src/native/platform', () => ({ isNative: false }));
vi.mock('../src/storage/media', () => ({ resolveCoverDataUrl: vi.fn() }));
vi.mock('../src/lib/trackLookup', () => ({ findTrack: () => undefined }));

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
