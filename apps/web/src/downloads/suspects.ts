import { loadValue, savePref } from '../lib/storage';

const KEY = 'repair-suspects';
const MAX_SUSPECTS = 50;

/** Remembers a song that failed to play, so the next health check looks at it first. */
export function markSuspect(trackId: string): void {
  const list = loadValue<string[]>(KEY, []).filter((id) => id !== trackId);
  list.push(trackId);
  savePref(KEY, list.slice(-MAX_SUSPECTS));
}

export function takeSuspects(): string[] {
  const list = loadValue<string[]>(KEY, []);
  savePref(KEY, []);
  return list;
}
