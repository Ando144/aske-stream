import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { DEVICE_LINK } from '@aske/shared/deviceLink';
import { cleanup } from '../src/cleanup';
import type { HubAppEnv } from '../src/env';
import { HubHttpError } from '../src/lib/http';
import { deviceLinkRoutes } from '../src/routes/deviceLinks';
import { createTestD1 } from './sqliteD1';

const ENVELOPE = 'AbC_-123'.repeat(20);

function setup() {
  const db = createTestD1();
  const app = new Hono<HubAppEnv>();
  app.route('/hub/v1/device-links', deviceLinkRoutes);
  app.onError((err, c) =>
    err instanceof HubHttpError
      ? c.json({ error: err.code }, err.status)
      : c.json({ error: 'internal_error' }, 500),
  );
  const call = (path: string, init?: RequestInit) =>
    app.request(`/hub/v1/device-links${path}`, init, { DB: db });
  const create = async () =>
    (await (await call('', { method: 'POST' })).json()) as { id: string; expiresAt: number };
  const put = (id: string, body: unknown) =>
    call(`/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  return { db, call, create, put };
}

describe('device links', () => {
  it('creates a mailbox that expires in a few minutes', async () => {
    const { create } = setup();
    const before = Date.now();
    const link = await create();
    expect(link.id).toMatch(/^[0-9a-f]{32}$/);
    expect(link.expiresAt).toBeGreaterThanOrEqual(before + DEVICE_LINK.ttlMs);
  });

  it('waits, hands the envelope over once and then forgets it', async () => {
    const { create, put, call } = setup();
    const { id } = await create();
    expect(await (await call(`/${id}`)).json()).toEqual({ status: 'waiting' });
    expect((await put(id, { envelope: ENVELOPE })).status).toBe(204);
    expect(await (await call(`/${id}`)).json()).toEqual({ status: 'ready', envelope: ENVELOPE });
    expect((await call(`/${id}`)).status).toBe(404);
  });

  it('keeps only the first envelope', async () => {
    const { create, put, call } = setup();
    const { id } = await create();
    await put(id, { envelope: ENVELOPE });
    const second = await put(id, { envelope: 'other' });
    expect(second.status).toBe(409);
    expect(await (await call(`/${id}`)).json()).toEqual({ status: 'ready', envelope: ENVELOPE });
  });

  it('rejects bad ids and bad envelopes', async () => {
    const { create, put, call } = setup();
    expect((await call('/nope')).status).toBe(404);
    expect((await put('0'.repeat(32), { envelope: ENVELOPE })).status).toBe(404);
    const { id } = await create();
    expect((await put(id, { envelope: 'has spaces!' })).status).toBe(400);
    expect((await put(id, { envelope: 'a'.repeat(DEVICE_LINK.envelopeMaxChars + 1) })).status).toBe(
      400,
    );
    expect((await put(id, {})).status).toBe(400);
  });

  it('answers 410 once the QR has expired, and cleanup removes it', async () => {
    const { create, put, call, db } = setup();
    const { id } = await create();
    await db.prepare('UPDATE device_links SET expires_at = 1 WHERE id = ?').bind(id).run();
    expect((await call(`/${id}`)).status).toBe(410);
    expect((await put(id, { envelope: ENVELOPE })).status).toBe(410);
    await cleanup({ DB: db as unknown as D1Database }, Date.now());
    expect(db.rows('SELECT id FROM device_links')).toEqual([]);
  });
});
