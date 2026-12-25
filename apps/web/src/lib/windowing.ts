/** Which rows of a long list are worth drawing. Pure, so that it can be tested without a browser. */

export interface RowRange {
  start: number;
  /** Not included. */
  end: number;
}

/** Up to this many songs the whole list is drawn, as it costs nothing. */
export const WINDOW_MIN_ROWS = 60;
/** Rows drawn beyond each edge of the screen, so that a fast scroll does not show a gap. */
const OVERSCAN = 14;
/** The range moves in steps, to draw several rows at once instead of one on every pixel. */
const STEP = 7;

export interface WindowInput {
  count: number;
  rowHeight: number;
  /** Top of the list measured from the top of the scrolling box; negative once scrolled past. */
  listTop: number;
  viewHeight: number;
}

export function visibleRange({ count, rowHeight, listTop, viewHeight }: WindowInput): RowRange {
  if (count <= WINDOW_MIN_ROWS || rowHeight <= 0) return { start: 0, end: count };
  const first = Math.floor(-listTop / rowHeight) - OVERSCAN;
  const last = Math.ceil((viewHeight - listTop) / rowHeight) + OVERSCAN;
  const start = Math.floor(first / STEP) * STEP;
  const end = Math.ceil(last / STEP) * STEP;
  // A list that got shorter can be left above the screen: something must still be drawn.
  const lastStart = Math.max(0, count - 2 * OVERSCAN);
  return {
    start: Math.min(Math.max(0, start), lastStart),
    end: Math.min(count, Math.max(end, 2 * OVERSCAN)),
  };
}

/** One piece of a windowed list: a row to draw, or empty space in place of `rows` rows. */
export type WindowSlot = { row: number } | { gap: 'before' | 'middle' | 'after'; rows: number };

/**
 * The pieces of a list from top to bottom. The `pinned` row is always drawn, in its own place:
 * a row being dragged has to exist even when the list has scrolled away from where it was.
 */
export function windowSlots(
  { start, end }: RowRange,
  count: number,
  pinned: number | null = null,
): WindowSlot[] {
  const rows = Array.from({ length: end - start }, (_, i) => start + i);
  if (pinned !== null && pinned >= 0 && pinned < start) rows.unshift(pinned);
  if (pinned !== null && pinned >= end && pinned < count) rows.push(pinned);

  const slots: WindowSlot[] = [];
  let next = 0;
  for (const row of rows) {
    if (row > next) slots.push({ gap: next === 0 ? 'before' : 'middle', rows: row - next });
    slots.push({ row });
    next = row + 1;
  }
  if (count > next) slots.push({ gap: 'after', rows: count - next });
  return slots;
}
