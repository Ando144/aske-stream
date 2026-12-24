// Calendar keys in local time: a mix changes at the user's midnight, not at UTC's.

const pad = (value: number) => String(value).padStart(2, '0');

const format = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function dayKey(now: number): string {
  return format(new Date(now));
}

/** The Monday of that week. */
export function weekKey(now: number): string {
  const date = new Date(now);
  const daysSinceMonday = (date.getDay() + 6) % 7;
  // Calendar arithmetic, so a 23 or 25 hour day does not shift the result.
  return format(new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysSinceMonday));
}

/** Noon of the day that many calendar days later: some zones have no midnight on clock changes. */
export function addDays(now: number, days: number): number {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12).getTime();
}
