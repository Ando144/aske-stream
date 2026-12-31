import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Station } from '@aske/shared';
import type { RadioItem } from '../src/player/types';

const stores = vi.hoisted(() => {
  function fake(initial: Record<string, unknown>) {
    type S = Record<string, unknown>;
    let state = initial;
    const listeners = new Set<(s: S, prev: S) => void>();
    const setState = (patch: S) => {
      const prev = state;
      state = { ...state, ...patch };
      listeners.forEach((l) => l(state, prev));
    };
    return {
      getState: () => state,
      setState,
      subscribe: (l: (s: S, prev: S) => void) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
    };
  }
  return {
    player: fake({ mode: 'idle', isPlaying: false, buffering: false, station: null }),
    radio: fake({ stations: [] }),
    live: fake({}),
  };
});

vi.mock('../src/stores/player', () => ({ usePlayer: stores.player }));
vi.mock('../src/stores/radio', () => ({ useRadio: stores.radio }));
vi.mock('../src/stores/radioLive', () => ({ useRadioLive: stores.live }));

import {
  addRecent,
  RECENTS_MAX,
  useRadioRecents,
  watchRadioRecents,
} from '../src/stores/radioRecents';

const item = (key: string): RadioItem => ({
  key,
  name: `N${key}`,
  streamUrl: `https://x/${key}`,
  favicon: '',
  hls: false,
  rbUuid: null,
  subtitle: '',
});
const keys = () => useRadioRecents.getState().items.map((x) => x.key);

describe('addRecent', () => {
  it('puts the last one first without repeating', () => {
    const list = addRecent(addRecent(addRecent([], item('a')), item('b')), item('a'));
    expect(list.map((x) => x.key)).toEqual(['a', 'b']);
  });

  it(`keeps ${RECENTS_MAX}`, () => {
    let list: RadioItem[] = [];
    for (let i = 0; i < 20; i++) list = addRecent(list, item(`${i}`));
    expect(list).toHaveLength(12);
    expect(list[0]?.key).toBe('19');
  });
});

describe('watchRadioRecents', () => {
  let stop: () => void;
  const play = (patch: Record<string, unknown>) => stores.player.setState(patch);

  beforeEach(() => {
    stop?.();
    play({ mode: 'idle', isPlaying: false, buffering: false, station: null, stationList: [] });
    stores.radio.setState({ stations: [] });
    useRadioRecents.getState().clear();
    stop = watchRadioRecents();
  });

  it('notes a station when it really sounds, not when it is tapped', () => {
    play({ mode: 'radio', station: item('a'), buffering: true });
    play({ isPlaying: true });
    expect(keys()).toEqual([]);
    play({ buffering: false });
    expect(keys()).toEqual(['a']);
  });

  it('ignores a station that never sounds, and songs', () => {
    play({ mode: 'radio', station: item('a'), buffering: true });
    play({ isPlaying: false, buffering: false });
    play({ mode: 'track', station: null, isPlaying: true });
    expect(keys()).toEqual([]);
  });

  it('can be emptied', () => {
    play({ mode: 'radio', station: item('a'), isPlaying: true });
    useRadioRecents.getState().clear();
    expect(keys()).toEqual([]);
  });

  it('carries a new name and image to the player and the recents', () => {
    const saved = { id: 's1', rbUuid: null, name: 'Ns1', favicon: '' } as Station;
    stores.radio.setState({ stations: [saved] });
    play({ mode: 'radio', station: item('s1'), stationList: [item('s1')], isPlaying: true });
    stores.radio.setState({ stations: [{ ...saved, name: 'New', favicon: 'https://x/i.jpg' }] });
    const expected = { name: 'New', favicon: 'https://x/i.jpg' };
    expect(stores.player.getState().station).toMatchObject(expected);
    expect(stores.player.getState().stationList).toEqual([expect.objectContaining(expected)]);
    expect(useRadioRecents.getState().items[0]).toMatchObject(expected);
  });
});
