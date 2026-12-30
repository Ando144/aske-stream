import { shiftMonthKey, utcMonthKey } from '@aske/shared/groups';
import { TELEMETRY_LIMITS } from '@aske/shared/telemetry';
import { TELEMETRY_DETAIL_LIMITS } from '@aske/shared/telemetryDetail';
import type { HubEnv } from './env';

const DAY_MS = 24 * 3600 * 1000;

function telemetryCleanup(db: D1Database, now: number): D1PreparedStatement[] {
  const idle = new Date(now);
  idle.setUTCMonth(idle.getUTCMonth() - TELEMETRY_LIMITS.keepMonths);
  const oldestMonth = shiftMonthKey(utcMonthKey(now), -(TELEMETRY_LIMITS.keepMonths - 1));
  const oldestDay = new Date(now - TELEMETRY_LIMITS.errorsKeepDays * DAY_MS)
    .toISOString()
    .slice(0, 10);
  const oldestDetail = new Date(now - TELEMETRY_DETAIL_LIMITS.keepDays * DAY_MS)
    .toISOString()
    .slice(0, 10);
  const orphan = 'install_hash NOT IN (SELECT install_hash FROM telemetry_installs)';
  return [
    db.prepare('DELETE FROM telemetry_installs WHERE last_seen < ?').bind(idle.getTime()),
    db.prepare(`DELETE FROM telemetry_months WHERE month < ? OR ${orphan}`).bind(oldestMonth),
    db.prepare(`DELETE FROM telemetry_errors WHERE day < ? OR ${orphan}`).bind(oldestDay),
    db.prepare(`DELETE FROM telemetry_habits WHERE month < ? OR ${orphan}`).bind(oldestMonth),
    db.prepare(`DELETE FROM telemetry_error_details WHERE day < ? OR ${orphan}`).bind(oldestDay),
    db.prepare(`DELETE FROM telemetry_days WHERE day < ? OR ${orphan}`).bind(oldestDetail),
    db.prepare(`DELETE FROM telemetry_successes WHERE day < ? OR ${orphan}`).bind(oldestDetail),
    db.prepare(`DELETE FROM telemetry_profiles WHERE ${orphan}`),
  ];
}

/** Drops expired shared lists and parcels, old telemetry, and rate-limit rows older than a day. */
export async function cleanup(env: Pick<HubEnv, 'DB'>, now: number): Promise<void> {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM shared_lists WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM parcels WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM device_links WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(now - DAY_MS),
    ...telemetryCleanup(env.DB, now),
  ]);
}
