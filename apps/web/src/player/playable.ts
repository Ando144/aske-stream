import type { RepeatMode } from './queue';

export interface Cursor {
  currentId: string | null;
  index: number;
  fromQueue: boolean;
  queue: string[];
  context: string[];
  repeat: RepeatMode;
}

export type CursorMove = Pick<Cursor, 'currentId' | 'index' | 'queue' | 'fromQueue'>;

/** List positions to try after the cursor; with repeat all, a single lap without shuffling. */
function listPositions(c: Cursor): number[] {
  const after: number[] = [];
  for (let i = c.index + 1; i < c.context.length; i++) after.push(i);
  if (c.repeat !== 'all') return after;
  // A queued song leaves the list position free; otherwise it is the current song itself.
  const last = c.fromQueue ? c.index : c.index - 1;
  for (let i = 0; i <= last && i < c.context.length; i++) after.push(i);
  return after;
}

/**
 * Order: current (if includeCurrent) → queue in order → list from index+1. Never visits a
 * position twice. Songs that cannot play stay where they were. null = none; the caller must
 * not change anything.
 */
export function nextPlayable(
  c: Cursor,
  canPlay: (id: string) => boolean,
  opts: { includeCurrent: boolean },
): CursorMove | null {
  const { currentId, index, queue, fromQueue } = c;
  if (opts.includeCurrent && currentId && canPlay(currentId)) {
    return { currentId, index, queue, fromQueue };
  }
  const queued = queue.findIndex(canPlay);
  if (queued >= 0) {
    return {
      currentId: queue[queued]!,
      index,
      queue: queue.filter((_, i) => i !== queued),
      fromQueue: true,
    };
  }
  const found = listPositions(c).find((i) => canPlay(c.context[i]!));
  if (found === undefined) return null;
  return { currentId: c.context[found]!, index: found, queue, fromQueue: false };
}
