import type { HomeKind, LocalTrack } from '../storage/types';

export const HEALTH_KEY = 'repair-health';
export const HEALTH_BATCH = 50;
export const HEALTH_EVERY_MS = 7 * 24 * 3600 * 1000;

export type HealthResult = 'ok' | 'broken' | 'unknown';

export interface HealthState {
  /** Position in the sorted id list of the round in progress; 0 = no round open. */
  cursor: number;
  /** When the last full round finished (ms). */
  lastRoundAt: number;
  /** Track ids found broken and not repaired or dismissed yet. */
  broken: string[];
}

export const INITIAL_HEALTH: HealthState = { cursor: 0, lastRoundAt: 0, broken: [] };

export function isRoundDue(
  s: HealthState,
  now: number,
  ctx: { visible: boolean; onWifi: boolean | undefined },
): boolean {
  if (!ctx.visible || ctx.onWifi !== true) return false;
  return s.cursor > 0 || now - s.lastRoundAt >= HEALTH_EVERY_MS;
}

export function checkableIds(tracks: readonly LocalTrack[], home: HomeKind): string[] {
  return tracks
    .filter((t) => Boolean(t.locations[home]))
    .map((t) => t.id)
    .sort();
}

export function pickBatch(
  ids: readonly string[],
  s: HealthState,
  suspects: readonly string[],
  size: number = HEALTH_BATCH,
): { ids: string[]; nextCursor: number; roundDone: boolean } {
  const known = new Set(ids);
  const picked: string[] = [];
  for (const id of suspects) {
    if (picked.length >= size) break;
    if (known.has(id) && !picked.includes(id)) picked.push(id);
  }
  let cursor = s.cursor;
  while (cursor < ids.length && picked.length < size) {
    const id = ids[cursor]!;
    cursor += 1;
    if (!picked.includes(id)) picked.push(id);
  }
  return { ids: picked, nextCursor: cursor, roundDone: cursor >= ids.length };
}

export function applyResults(
  s: HealthState,
  results: Record<string, HealthResult>,
  step: { nextCursor: number; roundDone: boolean; now: number },
): HealthState {
  const broken = s.broken.filter((id) => results[id] !== 'ok');
  for (const [id, r] of Object.entries(results)) {
    if (r === 'broken' && !broken.includes(id)) broken.push(id);
  }
  return step.roundDone
    ? { cursor: 0, lastRoundAt: step.now, broken }
    : { ...s, cursor: step.nextCursor, broken };
}

export function splitBroken(
  tracks: readonly LocalTrack[],
  broken: readonly string[],
): { refetch: LocalTrack[]; reimport: LocalTrack[] } {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  const refetch: LocalTrack[] = [];
  const reimport: LocalTrack[] = [];
  for (const id of broken) {
    const t = byId.get(id);
    if (!t) continue;
    (t.source === 'youtube' && t.sourceRef ? refetch : reimport).push(t);
  }
  return { refetch, reimport };
}
