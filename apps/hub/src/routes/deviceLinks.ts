import { Hono } from 'hono';
import { z } from 'zod';
import {
  DEVICE_LINK,
  isDeviceLinkEnvelope,
  isDeviceLinkId,
  type CreatedDeviceLink,
  type DeviceLinkStatus,
} from '@aske/shared/deviceLink';
import type { HubAppEnv } from '../env';
import { randomHex } from '../lib/crypto';
import { HubHttpError } from '../lib/http';
import { enforceRateLimit } from '../lib/rateLimit';

const HOUR_MS = 3600 * 1000;
const TEN_MIN_MS = 10 * 60 * 1000;

const PutBody = z.object({ envelope: z.string() });

const notFound = () => new HubHttpError(404, 'not_found', 'Link not found');

function requireId(raw: string): string {
  if (!isDeviceLinkId(raw)) throw notFound();
  return raw;
}

export const deviceLinkRoutes = new Hono<HubAppEnv>();

deviceLinkRoutes.post('/', async (c) => {
  await enforceRateLimit(c, c.env.DB, 'device-link', 20, HOUR_MS);
  const id = randomHex(DEVICE_LINK.idLength / 2);
  const expiresAt = Date.now() + DEVICE_LINK.ttlMs;
  await c.env.DB.prepare('INSERT INTO device_links (id, envelope, expires_at) VALUES (?, NULL, ?)')
    .bind(id, expiresAt)
    .run();
  const created: CreatedDeviceLink = { id, expiresAt };
  return c.json(created, 201);
});

// The phone drops the envelope. Only the first one is kept, so a later one cannot replace it.
deviceLinkRoutes.put('/:id', async (c) => {
  await enforceRateLimit(c, c.env.DB, 'device-link-put', 30, TEN_MIN_MS);
  const id = requireId(c.req.param('id'));
  const parsed = PutBody.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success || !isDeviceLinkEnvelope(parsed.data.envelope)) {
    throw new HubHttpError(400, 'invalid_request', 'envelope is not valid');
  }
  const result = await c.env.DB.prepare(
    'UPDATE device_links SET envelope = ? WHERE id = ? AND envelope IS NULL AND expires_at > ?',
  )
    .bind(parsed.data.envelope, id, Date.now())
    .run();
  if (result.meta.changes > 0) return c.body(null, 204);
  const row = await c.env.DB.prepare('SELECT envelope, expires_at FROM device_links WHERE id = ?')
    .bind(id)
    .first<{ envelope: string | null; expires_at: number }>();
  if (!row) throw notFound();
  if (row.expires_at <= Date.now()) throw new HubHttpError(410, 'expired', 'This QR has expired');
  throw new HubHttpError(409, 'already_used', 'This QR was already scanned');
});

// The browser polls. Reading a ready envelope deletes it, so it can be taken only once.
deviceLinkRoutes.get('/:id', async (c) => {
  await enforceRateLimit(c, c.env.DB, 'device-link-poll', 900, TEN_MIN_MS);
  const id = requireId(c.req.param('id'));
  const taken = await c.env.DB.prepare(
    'DELETE FROM device_links WHERE id = ? AND envelope IS NOT NULL AND expires_at > ? RETURNING envelope',
  )
    .bind(id, Date.now())
    .first<{ envelope: string }>();
  if (taken) {
    const ready: DeviceLinkStatus = { status: 'ready', envelope: taken.envelope };
    return c.json(ready);
  }
  const row = await c.env.DB.prepare('SELECT expires_at FROM device_links WHERE id = ?')
    .bind(id)
    .first<{ expires_at: number }>();
  if (!row) throw notFound();
  if (row.expires_at <= Date.now()) throw new HubHttpError(410, 'expired', 'This QR has expired');
  const waiting: DeviceLinkStatus = { status: 'waiting' };
  return c.json(waiting);
});
