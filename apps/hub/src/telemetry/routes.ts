import { Hono, type Context } from 'hono';
import { sanitizeTelemetryReport, TELEMETRY_LIMITS } from '@aske/shared/telemetry';
import type { HubAppEnv } from '../env';
import { deviceHashOf, invalidRequest, readJsonBody } from '../groups/auth';
import { HubHttpError } from '../lib/http';
import { checkRateLimit, enforceRateLimit, rateLimitKey } from '../lib/rateLimit';
import { D1TelemetryRepo, type TelemetryRepo } from './repo';

const TEN_MIN_MS = 600 * 1000;
const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Called right after inserting a new install; undoes the insert if it is not allowed.
 * Returns the response to send when there is no room, or null to go on.
 */
async function refuseNewInstall(c: Context<HubAppEnv>, repo: TelemetryRepo, hash: string) {
  if ((await repo.countInstalls()) > TELEMETRY_LIMITS.maxInstalls) {
    await repo.erase(hash);
    return c.json({ error: 'telemetry_full', message: 'No room for new installs' }, 503);
  }
  const key = await rateLimitKey(c, 'telemetry_new');
  if (!(await checkRateLimit(c.env.DB, key, TELEMETRY_LIMITS.newInstallsPerIpDay, DAY_MS))) {
    await repo.erase(hash);
    throw new HubHttpError(429, 'rate_limited', 'Too many requests, try again later');
  }
  return null;
}

export const telemetryRoutes = new Hono<HubAppEnv>();

telemetryRoutes.post('/', async (c) => {
  const hash = await deviceHashOf(c);
  await enforceRateLimit(c, c.env.DB, 'telemetry_report', 12, HOUR_MS);
  const now = Date.now();
  const body = await readJsonBody(c.req.raw, TELEMETRY_LIMITS.bodyMaxBytes);
  const report = sanitizeTelemetryReport(body, now);
  if (!report) throw invalidRequest('The report is not valid');

  const repo = new D1TelemetryRepo(c.env.DB);
  const status = await repo.upsertInstall(hash, report.platform, report.appVersion, now);
  const refusal = status === 'new' ? await refuseNewInstall(c, repo, hash) : null;
  if (refusal) return refusal;
  for (const stats of report.months) await repo.putMonth(hash, stats, now);
  const day = new Date(now).toISOString().slice(0, 10);
  await repo.addErrors(hash, day, report.appVersion, report.errors);
  if (report.extra) await repo.putExtra(hash, day, report.appVersion, report.extra, now);
  return c.body(null, 204);
});

telemetryRoutes.delete('/', async (c) => {
  const hash = await deviceHashOf(c);
  await enforceRateLimit(c, c.env.DB, 'telemetry_erase', 20, TEN_MIN_MS);
  await new D1TelemetryRepo(c.env.DB).erase(hash);
  return c.body(null, 204);
});
