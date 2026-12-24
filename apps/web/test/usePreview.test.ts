import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.Audio = class {
    preload = '';
    src = '';
    play() {
      return Promise.resolve();
    }
    pause() {}
    removeAttribute() {}
  };
  return { isPlaying: false, pause: vi.fn() };
});

// The hook only needs these four: no renderer required.
vi.mock('react', () => ({
  useRef: (current: unknown) => ({ current }),
  useState: (initial: unknown) => [initial, () => {}],
  useCallback: (fn: unknown) => fn,
  useEffect: () => {},
}));
vi.mock('../src/native/downloader', () => ({
  Downloader: { audioUrl: async () => ({ url: 'https://x/sample' }) },
}));
vi.mock('../src/stores/player', () => ({ usePlayer: { getState: () => h } }));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));

import { usePreview } from '../src/components/spotify/run/usePreview';
import { rt } from '../src/player/runtime';

beforeEach(() => {
  rt.cancelCut = vi.fn();
});

describe('listening to a sample', () => {
  it('forgets a cut, so the music does not come back after the sample', () => {
    usePreview().toggle('v1');
    expect(rt.cancelCut).toHaveBeenCalled();
    expect(h.pause).not.toHaveBeenCalled();
  });
});
