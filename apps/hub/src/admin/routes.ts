import { Hono, type Context } from 'hono';
import { isMonthKey, utcMonthKey } from '@aske/shared/groups';
import type { HubAppEnv } from '../env';
import { invalidRequest } from '../groups/auth';
import { safeEqual } from '../lib/crypto';
import { checkRateLimit, rateLimitKey } from '../lib/rateLimit';
import { D1TelemetryRepo } from '../telemetry/repo';
import { buildAdminStats } from './stats';

const HOUR_MS = 3600 * 1000;
const MAX_FAILURES_PER_HOUR = 10;
const MIN_KEY_LENGTH = 32;

function bearerToken(c: Context<HubAppEnv>): string {
  return /^Bearer (.+)$/i.exec(c.req.header('Authorization') ?? '')?.[1] ?? '';
}

/** Returns the response that refuses the caller, or null when the admin key is right. */
async function refuseAccess(c: Context<HubAppEnv>, adminKey: string) {
  // The attempt is counted before comparing and refunded on success, so that parallel guesses
  // cannot all pass the limit before any of them is recorded as a failure.
  const key = await rateLimitKey(c, 'admin_auth');
  if (!(await checkRateLimit(c.env.DB, key, MAX_FAILURES_PER_HOUR, HOUR_MS))) {
    return c.json({ error: 'rate_limited', message: 'Too many requests, try again later' }, 429);
  }
  if (!(await safeEqual(bearerToken(c), adminKey))) {
    return c.json({ error: 'unauthorized', message: 'Wrong admin key' }, 401);
  }
  await c.env.DB.prepare('UPDATE rate_limits SET count = count - 1 WHERE key = ? AND count > 0')
    .bind(key)
    .run();
  return null;
}

export const adminRoutes = new Hono<HubAppEnv>();

adminRoutes.get('/stats', async (c) => {
  const adminKey = c.env.ADMIN_KEY ?? '';
  if (adminKey.length < MIN_KEY_LENGTH) {
    return c.json({ error: 'admin_disabled', message: 'The admin panel is not configured' }, 503);
  }
  const refusal = await refuseAccess(c, adminKey);
  if (refusal) return refusal;
  const now = Date.now();
  const month = c.req.query('month') ?? utcMonthKey(now);
  if (!isMonthKey(month)) throw invalidRequest('The month is not valid');
  return c.json(await buildAdminStats(new D1TelemetryRepo(c.env.DB), month, now));
});
