/** Pure maths and number formats behind the bar charts of the statistics. */

export type ChartKind = 'day' | 'month' | 'hour' | 'weekday';

const STEPS = [1, 2, 2.5, 5, 10];
const DAY_TICK = 5;
const HOUR_TICK = 6;
const MONTH_TICK = 2;

/** Top of the scale: a tidy number not below `max`; at least 1, so nothing divides by zero. */
export function niceMax(max: number): number {
  if (max <= 1) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  return STEPS.map((step) => step * power).find((top) => top >= max) ?? max;
}

/** Height of a bar from 0 to 1. */
export function barFraction(value: number, max: number): number {
  return max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
}

/** Which bars carry a label, few enough not to overlap on a narrow phone with large text. */
export function tickIndices(kind: ChartKind, count: number): number[] {
  const all = Array.from({ length: count }, (_, i) => i);
  if (kind === 'day') return all.filter((i) => i === 0 || (i + 1) % DAY_TICK === 0);
  if (kind === 'hour') return all.filter((i) => i % HOUR_TICK === 0);
  if (kind === 'month') return all.filter((i) => i % MONTH_TICK === 0);
  return all;
}

export const formatHour = (hour: number): string => `${String(hour).padStart(2, '0')}:00`;

export function splitMinutes(total: number): { hours: number; minutes: number } {
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/** Index of the highest value (the first one on a tie), or -1 if there is nothing above zero. */
export function peakIndex(values: number[]): number {
  const max = Math.max(0, ...values);
  return max > 0 ? values.indexOf(max) : -1;
}

/** Local calendar day as '2026-12-05', comparable with the keys of a series. */
function dayKey(epochMs: number): string {
  const d = new Date(epochMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The minutes of a series, with null where nothing can be known: before the first record and
 * after today. Those are not days without music and must not be drawn as such.
 */
export function knownValues(
  series: { key: string; minutes: number }[],
  firstRecordAt: number | null,
  now: number,
): (number | null)[] {
  if (firstRecordAt === null) return series.map(() => null);
  const first = dayKey(firstRecordAt);
  const today = dayKey(now);
  return series.map(({ key, minutes }) =>
    key >= first.slice(0, key.length) && key <= today.slice(0, key.length) ? minutes : null,
  );
}
