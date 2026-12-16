import {
  TELEMETRY_EXTRA_LIMITS as LIMIT,
  type TelemetryFeature,
  type TelemetryHabits,
} from '@aske/shared/telemetryExtra';
import { monthKeyOfPeriod } from '../groups/snapshot';
import { periodRange, type PlayRecord, type RecapPeriod } from '../stats/recap';

const toMinutes = (sec: number): number => Math.min(LIMIT.maxMonthMinutes, Math.round(sec / 60));

/** Durations in seconds of each run of listens without a gap longer than sessionGapMs. */
function sessionSeconds(sorted: PlayRecord[]): number[] {
  const sessions: { start: number; end: number }[] = [];
  for (const r of sorted) {
    const end = r.startedAt + r.listenedSec * 1000;
    const last = sessions.at(-1);
    if (last && r.startedAt <= last.end + LIMIT.sessionGapMs) last.end = Math.max(last.end, end);
    else sessions.push({ start: r.startedAt, end });
  }
  return sessions.map((s) => (s.end - s.start) / 1000);
}

export function buildHabits(
  records: PlayRecord[],
  period: RecapPeriod,
  features: Partial<Record<TelemetryFeature, number>>,
): TelemetryHabits {
  const { from, to } = periodRange(period);
  const played = records
    .filter((r) => !r.skipped && r.startedAt >= from && r.startedAt < to)
    .sort((a, b) => a.startedAt - b.startedAt);
  const hours = Array<number>(24).fill(0);
  const weekdays = Array<number>(7).fill(0);
  let offlineSec = 0;
  for (const r of played) {
    const start = new Date(r.startedAt);
    hours[start.getHours()]! += r.listenedSec;
    // getDay() starts the week on Sunday; the report starts it on Monday.
    weekdays[(start.getDay() + 6) % 7]! += r.listenedSec;
    if (r.offline) offlineSec += r.listenedSec;
  }
  const sessions = sessionSeconds(played);
  return {
    month: monthKeyOfPeriod(period),
    hours: hours.map(toMinutes),
    weekdays: weekdays.map(toMinutes),
    sessions: Math.min(LIMIT.maxCount, sessions.length),
    sessionMinutes: toMinutes(sessions.reduce((sum, sec) => sum + sec, 0)),
    longestSessionMinutes: toMinutes(sessions.reduce((max, sec) => Math.max(max, sec), 0)),
    offlineMinutes: toMinutes(offlineSec),
    features,
  };
}
