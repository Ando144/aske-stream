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
