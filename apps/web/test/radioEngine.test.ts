import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/stores/radio', () => ({ catalog: { click: async () => {} } }));
vi.mock('../src/stores/ui', () => ({ toast() {} }));
vi.mock('../src/player/runtime', () => ({
  audio: { canPlayType: () => '', play: async () => {} },
  rt: { loadSeq: 0, userPauseSeq: 0, hls: null },
  resetSource() {},
}));
const hls = vi.hoisted(() => ({ onError: (_e: string, _d: { fatal: boolean }) => {} }));
vi.mock('hls.js/light', () => ({
  default: class {
    static Events = { ERROR: 'error' };
    static isSupported = () => true;
    on(_event: string, fn: typeof hls.onError) {
      hls.onError = fn;
    }
    loadSource() {}
    attachMedia() {}
  },
}));

import { onStreamFailure, reconnectRadio, stationAt } from '../src/player/radioEngine';
import { rt } from '../src/player/runtime';
import type { RadioItem } from '../src/player/types';

const station = (key: string) => ({ key, name: key }) as unknown as RadioItem;
const list = ['a', 'b', 'c'].map(station);

describe('stationAt', () => {
  it('moves forward and wraps around', () => {
    expect(stationAt(list, 'a', 1)?.key).toBe('b');
    expect(stationAt(list, 'c', 1)?.key).toBe('a');
  });

  it('moves backward and wraps around', () => {
    expect(stationAt(list, 'b', -1)?.key).toBe('a');
    expect(stationAt(list, 'a', -1)?.key).toBe('c');
  });

  it('returns null with zero or one station', () => {
    expect(stationAt([], undefined, 1)).toBeNull();
    expect(stationAt([station('a')], 'a', -1)).toBeNull();
  });
});

describe('hls.js errors', () => {
  const live = { ...station('h'), streamUrl: 'https://x/live.m3u8', hls: true };

  it('reports only the fatal ones of the station that is loaded', async () => {
    const failure = vi.fn();
    onStreamFailure(failure);
    await reconnectRadio(live);
    hls.onError('error', { fatal: false });
    expect(failure).not.toHaveBeenCalled();
    hls.onError('error', { fatal: true });
    expect(failure).toHaveBeenCalledTimes(1);
    rt.loadSeq++;
    hls.onError('error', { fatal: true });
    expect(failure).toHaveBeenCalledTimes(1);
  });
});
