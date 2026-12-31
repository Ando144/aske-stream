import { create } from 'zustand';
import type { Station } from '@aske/shared';
import { loadValue, savePref } from '../lib/storage';
import type { RadioItem } from '../player/types';
import { usePlayer } from './player';
import { useRadio } from './radio';
import { useRadioLive } from './radioLive';

export const RECENTS_MAX = 12;
const STORAGE_KEY = 'radio-recents';

/** Last heard first, each station once. */
export function addRecent(list: RadioItem[], item: RadioItem): RadioItem[] {
  return [item, ...list.filter((x) => x.key !== item.key)].slice(0, RECENTS_MAX);
}

interface RecentsState {
  items: RadioItem[];
  add: (item: RadioItem) => void;
  clear: () => void;
}

export const useRadioRecents = create<RecentsState>((set, get) => {
  const keep = (items: RadioItem[]) => {
    set({ items });
    savePref(STORAGE_KEY, items);
  };
  return {
    items: loadValue<RadioItem[]>(STORAGE_KEY, []),
    add: (item) => keep(addRecent(get().items, item)),
    clear: () => keep([]),
  };
});

type Look = Pick<RadioItem, 'key' | 'name' | 'favicon'>;

/** Stations whose name or image is no longer what it was. */
function changedLooks(stations: Station[], before: Station[]): Look[] {
  const old = new Map(before.map((s) => [s.id, s]));
  return stations
    .filter((s) => {
      const was = old.get(s.id);
      return was && (was.name !== s.name || was.favicon !== s.favicon);
    })
    .map((s) => ({ key: s.rbUuid ?? s.id, name: s.name, favicon: s.favicon }));
}

/** The player and the recents hold copies of a station: this keeps them like the saved one. */
function applyLook({ key, name, favicon }: Look): void {
  const patch = (item: RadioItem) => (item.key === key ? { ...item, name, favicon } : item);
  const { station, stationList } = usePlayer.getState();
  const { items } = useRadioRecents.getState();
  if (items.some((x) => x.key === key)) {
    const next = items.map(patch);
    useRadioRecents.setState({ items: next });
    savePref(STORAGE_KEY, next);
  }
  usePlayer.setState({
    station: station && patch(station),
    stationList: (stationList ?? []).map(patch),
  });
  // The notification is only repainted when the live radio state changes.
  if (station?.key === key) useRadioLive.setState({});
}

/**
 * Notes a station once it really sounds (not when it is tapped) and follows edits of the saved
 * ones. Returns the function that stops it.
 */
export function watchRadioRecents(): () => void {
  let heard: string | null = null;
  const unPlayer = usePlayer.subscribe((s) => {
    if (s.mode !== 'radio' || !s.station) {
      heard = null;
    } else if (s.isPlaying && !s.buffering && s.station.key !== heard) {
      heard = s.station.key;
      useRadioRecents.getState().add(s.station);
    }
  });
  const unRadio = useRadio.subscribe((s, prev) => {
    if (s.stations !== prev.stations) changedLooks(s.stations, prev.stations).forEach(applyLook);
  });
  return () => {
    unPlayer();
    unRadio();
  };
}
