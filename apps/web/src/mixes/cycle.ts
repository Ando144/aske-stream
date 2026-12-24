import { addDays, dayKey, weekKey } from './dates';
import type { Doubts, Mix, MixKind, NextMix } from './types';

/** When a mix is prepared, shown and replaced. Pure. */

export type AudioState = 'ready' | 'missing' | 'gone';
export type AudioOf = (id: string) => AudioState;

export const MIN_SONGS = 3;
export const MAX_FAILS = 2;

/** Friday, Saturday and Sunday, as `Date.getDay()` numbers them. */
const WEEK_END = new Set([5, 6, 0]);

export function currentKey(kind: MixKind, now: number): string {
  return kind === 'daily' ? dayKey(now) : weekKey(now);
}

/** Tomorrow, or next Monday. */
export function nextKey(kind: MixKind, now: number): string {
  return currentKey(kind, addDays(now, kind === 'daily' ? 1 : 7));
}

export function isCurrent(mix: Mix | undefined, now: number): boolean {
  return !!mix && mix.key === currentKey(mix.kind, now);
}

/** A weekly mix made a whole week ahead would not learn from the latest listening. */
export function shouldPrepare(kind: MixKind, visible: Mix | undefined, now: number): boolean {
  if (kind === 'daily') return true;
  return !isCurrent(visible, now) || WEEK_END.has(new Date(now).getDay());
}

function without<T extends Mix>(mix: T, drop: ReadonlySet<string>): T {
  const keep = (id: string) => !drop.has(id);
  return { ...mix, ids: mix.ids.filter(keep), newIds: mix.newIds.filter(keep) };
}

/** Same object if unchanged. */
export function withoutGone<T extends Mix>(mix: T, audio: AudioOf): T {
  const gone = new Set(mix.ids.filter((id) => audio(id) === 'gone'));
  return gone.size ? without(mix, gone) : mix;
}

export function missingIds(mix: Mix, audio: AudioOf): string[] {
  return mix.ids.filter((id) => audio(id) === 'missing');
}

export function isComplete(mix: Mix, audio: AudioOf): boolean {
  if (missingIds(mix, audio).length) return false;
  return mix.ids.filter((id) => audio(id) === 'ready').length >= MIN_SONGS;
}

/** Counts one failed attempt for each of these songs; drops those that reach MAX_FAILS. */
export function withFailures(next: NextMix, ids: readonly string[]): NextMix {
  const failed = ids.filter((id) => next.ids.includes(id));
  if (!failed.length) return next;
  const fails = { ...next.fails };
  const drop = new Set<string>();
  for (const id of failed) {
    const count = (fails[id] ?? 0) + 1;
    if (count < MAX_FAILS) fails[id] = count;
    else {
      delete fails[id];
      drop.add(id);
    }
  }
  return without({ ...next, fails }, drop);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** The saved doubts about songs that are still in one of these mixes. */
export function keptDoubts(saved: unknown, mixes: readonly Mix[]): Doubts {
  if (!isRecord(saved)) return {};
  const wanted = new Set(mixes.flatMap((mix) => mix.ids));
  const entries = Object.entries(saved).filter(
    (entry): entry is [string, number] => wanted.has(entry[0]) && Number.isFinite(entry[1]),
  );
  return Object.fromEntries(entries);
}

export function promote(next: NextMix, now: number): Mix {
  const { kind, ids, newIds } = next;
  return { kind, key: currentKey(kind, now), builtAt: now, ids, newIds };
}

const isIds = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((id) => typeof id === 'string');

function readV1(kind: MixKind, value: unknown): NextMix | null {
  if (!isRecord(value)) return null;
  const { key, builtAt, ids, newIds } = value;
  if (typeof key !== 'string' || typeof builtAt !== 'number') return null;
  if (!isIds(ids) || !isIds(newIds) || !ids.length) return null;
  return { kind, key, builtAt, ids, newIds, fails: {} };
}

/**
 * The mixes of the 0.23 (`saved` is the whole `mixes-v1` value, `{ home, mixes }`) as next ones:
 * the daily one, and the weekly one if it is this week's. The caller checks the home.
 */
export function fromV1(saved: unknown, now: number): Partial<Record<MixKind, NextMix>> {
  const mixes = isRecord(saved) && isRecord(saved.mixes) ? saved.mixes : {};
  const daily = readV1('daily', mixes.daily);
  const weekly = readV1('weekly', mixes.weekly);
  return {
    ...(daily && { daily }),
    ...(weekly?.key === weekKey(now) && { weekly }),
  };
}
