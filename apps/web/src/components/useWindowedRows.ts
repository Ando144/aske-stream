import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { visibleRange, WINDOW_MIN_ROWS, type RowRange } from '../lib/windowing';

/** Height of a song row with the usual text size, until a real one is measured. */
const DEFAULT_ROW_PX = 60;

interface WindowedRows extends RowRange {
  listRef: RefObject<HTMLDivElement | null>;
  windowed: boolean;
  rowHeight: number;
  /** Space to leave in place of the rows not drawn. */
  before: number;
  after: number;
}

/**
 * Draws only the rows near the screen of a list that scrolls inside `.main`. All rows must be
 * equally tall; the height is measured, because the phone's text size changes it.
 * `enabled: false` draws them all, for lists that scroll somewhere else.
 */
export function useWindowedRows(
  count: number,
  { rowSelector = '.track', enabled = true } = {},
): WindowedRows {
  const listRef = useRef<HTMLDivElement>(null);
  const [rowHeight, setRowHeight] = useState(DEFAULT_ROW_PX);
  const [range, setRange] = useState<RowRange>({ start: 0, end: WINDOW_MIN_ROWS });
  const windowed = enabled && count > WINDOW_MIN_ROWS;

  const update = useCallback(() => {
    const list = listRef.current;
    const box = list?.closest('.main');
    if (!list || !box) return;
    const measured =
      list.querySelector(rowSelector)?.getBoundingClientRect().height || DEFAULT_ROW_PX;
    setRowHeight(measured);
    const next = visibleRange({
      count,
      rowHeight: measured,
      listTop: list.getBoundingClientRect().top - box.getBoundingClientRect().top,
      viewHeight: box.clientHeight,
    });
    setRange((now) => (now.start === next.start && now.end === next.end ? now : next));
  }, [count, rowSelector]);

  useLayoutEffect(() => {
    const box = listRef.current?.closest('.main');
    if (!windowed || !box) return;
    update();
    // The page too: something above the list can appear or go away without any scroll.
    const observer = new ResizeObserver(update);
    observer.observe(box);
    if (listRef.current?.parentElement) observer.observe(listRef.current.parentElement);
    box.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      box.removeEventListener('scroll', update);
    };
  }, [windowed, update]);

  const end = windowed ? Math.min(range.end, count) : count;
  const start = windowed ? Math.min(range.start, end) : 0;
  return {
    listRef,
    windowed,
    rowHeight,
    start,
    end,
    before: start * rowHeight,
    after: (count - end) * rowHeight,
  };
}
