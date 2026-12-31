export type ReadyRecap =
  | { kind: 'month'; key: string; year: number; month: number } // key 'm:2026-12'
  | { kind: 'year'; key: string; year: number }; // key 'y:2026'

const MONTH_LAST_DAY = 10;

const hasYear = (year: number, playMonths: string[]): boolean =>
  playMonths.some((m) => m.startsWith(`${year}-`));

/** The year (all January) wins over the month (days 1 to 10); null if nothing or no plays. */
export function readyRecap(playMonths: string[], now: number): ReadyRecap | null {
  const today = new Date(now);
  const lastYear = today.getFullYear() - 1;
  if (today.getMonth() === 0 && hasYear(lastYear, playMonths)) {
    return { kind: 'year', key: `y:${lastYear}`, year: lastYear };
  }
  if (today.getDate() > MONTH_LAST_DAY) return null;
  const previous = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const year = previous.getFullYear();
  const month = previous.getMonth() + 1;
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  if (!playMonths.includes(monthKey)) return null;
  return { kind: 'month', key: `m:${monthKey}`, year, month };
}

/** The year is over and has plays. No limit on how old it is. */
export function yearAvailable(year: number, playMonths: string[], now: number): boolean {
  return new Date(now).getFullYear() > year && hasYear(year, playMonths);
}
