/// <reference path="../../hub/test/node-sqlite.d.ts" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIMITS, SESSION_COOKIE, type SessionInfo } from '@aske/shared';
import app from '../src/index';
import { base64url, SESSION_MAX_AGE_S } from '../src/lib/crypto';
import { createTestD1, type SqliteD1 } from './sqliteD1';

const KEY = 'test-access-key-0123456789abcdef';
const HOUR = 60 * 60 * 1000;
const NOW = 1_800_000_000_000;
const UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';

let db: SqliteD1;
let now: number;

beforeEach(() => {
  db = createTestD1();
  now = NOW;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
});

afterEach(() => {
  vi.restoreAllMocks();
});

interface Init {
  method?: string;
  bearer?: string;
  cookie?: string;
  json?: unknown;
}

async function call(path: string, { method = 'GET', bearer, cookie, json }: Init = {}) {
  const headers: Record<string, string> = { 'user-agent': UA };
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  if (cookie) headers.cookie = `${SESSION_COOKIE}=${cookie}`;
  if (json !== undefined) headers['content-type'] = 'application/json';
  return app.request(
    path,
    { method, headers, body: json === undefined ? undefined : JSON.stringify(json) },
    { DB: db as unknown as D1Database, ACCESS_KEY: KEY, BUCKET: { get: async () => null } },
  );
}

const body = async <T>(res: Response) => (await res.json()) as T;
const errorOf = async (res: Response) => (await body<{ error: string }>(res)).error;

const pair = async (json: unknown = { key: KEY }) =>
  body<{ token: string }>(await call('/api/auth/pair', { method: 'POST', json }));

const sessions = async (bearer = KEY) =>
  (await body<{ sessions: SessionInfo[] }>(await call('/api/auth/sessions', { bearer }))).sessions;

/** Pairs a second device and returns its token and the id of its row. */
async function device() {
  const { token } = await pair();
  return { token, id: token.split('.')[1]! };
}

async function legacyToken(issuedAt: number) {
  const encoder = new TextEncoder();
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(KEY),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const payload = `v1.${issuedAt}`;
  const signature = await crypto.subtle.sign('HMAC', hmacKey, encoder.encode(payload));
  return `${payload}.${base64url(signature)}`;
}

const changes = () => db.rows<{ n: number }>('SELECT total_changes() AS n')[0]!.n;

describe('pairing', () => {
  it('issues a v2 token, sets the cookie and records the device', async () => {
    const res = await call('/api/auth/pair', { method: 'POST', json: { key: KEY } });
    expect(res.status).toBe(200);
    const { token } = await body<{ token: string }>(res);
    expect(token).toMatch(/^v2\./);
    expect(res.headers.get('set-cookie')).toContain(`Max-Age=${SESSION_MAX_AGE_S}`);
    expect(await sessions(token)).toMatchObject([
      { kind: 'browser', os: 'Linux', label: 'Firefox', current: true },
    ]);
  });

  it('pairs with a code once', async () => {
    const made = await call('/api/auth/pairing-codes', { method: 'POST', bearer: KEY });
    const { code } = await body<{ code: string }>(made);
    expect((await pair({ code })).token).toMatch(/^v2\./);
    const again = await call('/api/auth/pair', { method: 'POST', json: { code } });
    expect(await errorOf(again)).toBe('invalid_code');
    expect(await sessions()).toHaveLength(1);
  });

  it('does not spend the code if the session cannot be created', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const made = await call('/api/auth/pairing-codes', { method: 'POST', bearer: KEY });
    const { code } = await body<{ code: string }>(made);
    db.script('ALTER TABLE sessions RENAME TO sessions_off');
    const failed = await call('/api/auth/pair', { method: 'POST', json: { code } });
    expect(failed.status).toBe(503);
    db.script('ALTER TABLE sessions_off RENAME TO sessions');
    expect((await pair({ code })).token).toMatch(/^v2\./);
  });

  it('pairs even if the purge of old rows fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.script(`CREATE TRIGGER no_purge BEFORE DELETE ON sessions
      BEGIN SELECT RAISE(ABORT, 'purge failed'); END`);
    db.script(`INSERT INTO sessions (id, key_tag, created_at, last_used_at)
      VALUES ('very-old-row', 'x', 1, 1)`);
    expect((await pair()).token).toMatch(/^v2\./);
    expect(console.error).toHaveBeenCalled();
  });
});

describe('without the sessions table', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.script('DROP TABLE sessions');
  });

  it('answers 503 to a token and works with the access key', async () => {
    const res = await call('/api/library', { bearer: await legacyToken(NOW) });
    expect(res.status).toBe(503);
    expect(await errorOf(res)).toBe('sessions_unavailable');
    expect((await call('/api/auth/status', { cookie: await legacyToken(NOW) })).status).toBe(503);
    expect((await call('/api/library', { bearer: KEY })).status).toBe(200);
    expect(console.error).toHaveBeenCalled();
  });

  it('does not touch D1 for a bearer that is not shaped like a token', async () => {
    expect((await call('/api/library', { bearer: 'v1.1.bad' })).status).toBe(401);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('still clears the cookie on logout', async () => {
    const res = await call('/api/auth/logout', { method: 'POST', cookie: await legacyToken(NOW) });
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0');
  });
});

describe('renewal', () => {
  it('writes at most once for two requests in the same hour', async () => {
    const { token } = await device();
    now += HOUR;
    const before = changes();
    await call('/api/library', { bearer: token });
    now += HOUR - 1;
    await call('/api/library', { bearer: token });
    expect(changes() - before).toBe(1);
  });

  it.each(['/api/auth/status', '/api/library'])(
    'renews the cookie on %s when due',
    async (path) => {
      const { token } = await device();
      expect((await call(path, { cookie: token })).headers.get('set-cookie')).toBeNull();
      now += HOUR;
      const set = (await call(path, { cookie: token })).headers.get('set-cookie');
      expect(set).toContain(`${SESSION_COOKIE}=${token}`);
      expect(set).toContain(`Max-Age=${SESSION_MAX_AGE_S}`);
    },
  );

  it('never sets the cookie on media or other routes, and keeps the touch for later', async () => {
    const { token } = await device();
    now += HOUR;
    const before = changes();
    for (const path of ['/media/audio/AAAAAAAAAAAAAAAA', '/api/stations']) {
      expect((await call(path, { cookie: token })).headers.get('set-cookie')).toBeNull();
    }
    expect(changes()).toBe(before);
  });

  it('renews bearer and ?t= on any route without a cookie', async () => {
    const { token } = await device();
    for (const [path, init] of [
      ['/api/stations', { bearer: token }],
      [`/media/audio/AAAAAAAAAAAAAAAA?t=${token}`, {}],
    ] as const) {
      now += HOUR;
      expect((await call(path, init)).headers.get('set-cookie')).toBeNull();
      expect(db.rows('SELECT 1 FROM sessions WHERE last_used_at = ?', now)).toHaveLength(1);
    }
  });

  it('lets the request through if the renewal fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { token } = await device();
    db.script(`CREATE TRIGGER no_touch BEFORE UPDATE ON sessions
      BEGIN SELECT RAISE(ABORT, 'touch failed'); END`);
    now += HOUR;
    const res = await call('/api/library', { cookie: token });
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
});

describe('closing sessions', () => {
  it('rejects a closed session and keeps its cookie so the app can confirm', async () => {
    const [mine, other] = [await device(), await device()];
    const path = `/api/auth/sessions/${other.id}`;
    expect((await call(path, { method: 'DELETE', bearer: mine.token })).status).toBe(204);
    expect((await call(path, { method: 'DELETE', bearer: mine.token })).status).toBe(204);

    const api = await call('/api/library', { bearer: other.token });
    expect(api.status).toBe(401);
    expect(await errorOf(api)).toBe('session_revoked');
    const media = await call(`/media/audio/AAAAAAAAAAAAAAAA?t=${other.token}`);
    expect(await errorOf(media)).toBe('session_revoked');
    const status = await call('/api/auth/status', { cookie: other.token });
    expect(await body(status)).toEqual({ paired: false, reason: 'session_revoked' });
    expect(status.headers.get('set-cookie')).toBeNull();
  });

  it('refuses to close the own session or an unknown one', async () => {
    const mine = await device();
    const own = await call(`/api/auth/sessions/${mine.id}`, {
      method: 'DELETE',
      bearer: mine.token,
    });
    expect(own.status).toBe(400);
    expect(await errorOf(own)).toBe('current_session');
    const unknown = await call('/api/auth/sessions/doesNotExist1234', {
      method: 'DELETE',
      bearer: mine.token,
    });
    expect(unknown.status).toBe(404);
    expect(await body(unknown)).toMatchObject({ message: 'Session not found' });
  });

  it('closes all the others', async () => {
    const [mine, other] = [await device(), await device()];
    const res = await call('/api/auth/sessions/close-others', {
      method: 'POST',
      bearer: mine.token,
    });
    expect(await body(res)).toEqual({ closed: 1 });
    expect((await sessions(mine.token)).map((s) => s.id)).toEqual([mine.id]);
    expect((await call('/api/library', { bearer: other.token })).status).toBe(401);
  });

  it('voids a code created before the session was closed', async () => {
    const [mine, other] = [await device(), await device()];
    const made = await call('/api/auth/pairing-codes', { method: 'POST', bearer: other.token });
    const { code } = await body<{ code: string }>(made);
    await call(`/api/auth/sessions/${other.id}`, { method: 'DELETE', bearer: mine.token });
    const res = await call('/api/auth/pair', { method: 'POST', json: { code } });
    expect(await errorOf(res)).toBe('invalid_code');
  });

  it('does not store a code if the session is closed while creating it', async () => {
    const other = await device();
    const prepare = db.prepare.bind(db);
    vi.spyOn(db, 'prepare').mockImplementation((sql) => {
      if (sql.startsWith('DELETE FROM pairing_codes')) {
        db.script(`UPDATE sessions SET ended_at = 1, ended_reason = 'revoked'`);
      }
      return prepare(sql);
    });
    const res = await call('/api/auth/pairing-codes', { method: 'POST', bearer: other.token });
    expect(res.status).toBe(401);
    expect(await errorOf(res)).toBe('session_revoked');
    expect(db.rows('SELECT 1 FROM pairing_codes')).toHaveLength(0);
  });

  it('logs out with a generic 401 afterwards', async () => {
    const mine = await device();
    const res = await call('/api/auth/logout', { method: 'POST', bearer: mine.token });
    expect(await body(res)).toEqual({ paired: false });
    expect(await errorOf(await call('/api/library', { bearer: mine.token }))).toBe('unauthorized');
    const status = await call('/api/auth/status', { cookie: mine.token });
    expect(await body(status)).toEqual({ paired: false });
  });

  it('requires authentication on every sessions route', async () => {
    const routes = [
      ['GET', '/api/auth/sessions'],
      ['PATCH', '/api/auth/sessions/doesNotExist1234'],
      ['DELETE', '/api/auth/sessions/doesNotExist1234'],
      ['POST', '/api/auth/sessions/close-others'],
    ] as const;
    for (const [method, path] of routes) {
      expect((await call(path, { method })).status).toBe(401);
    }
  });
});

describe('renaming', () => {
  const rename = (id: string, name: unknown) =>
    call(`/api/auth/sessions/${id}`, { method: 'PATCH', bearer: KEY, json: { name } });

  it('cleans the name before saving it', async () => {
    const { id } = await device();
    const res = await rename(id, '  Sala\u0007 de\u202e estar\u2066  ');
    expect(await body(res)).toMatchObject({ id, name: 'Sala de estar', current: false });
  });

  it('accepts the longest allowed name', async () => {
    const { id } = await device();
    expect((await rename(id, 'a'.repeat(LIMITS.sessionNameMax))).status).toBe(200);
  });

  it.each(['', '   ', 'a'.repeat(LIMITS.sessionNameMax + 1), '\u0000\u202e\u2069', 7])(
    'rejects the name %j',
    async (name) => {
      const { id } = await device();
      expect((await rename(id, name)).status).toBe(400);
    },
  );

  it('answers 404 for a session that does not exist', async () => {
    expect((await rename('doesNotExist1234', 'x')).status).toBe(404);
  });
});

describe('v1 tokens', () => {
  it('registers itself and shows up in the list', async () => {
    const token = await legacyToken(NOW - HOUR);
    expect((await call('/api/library', { bearer: token })).status).toBe(200);
    expect(await sessions(token)).toMatchObject([{ current: true }]);
  });
});
