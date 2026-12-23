/// <reference path="../../hub/test/node-sqlite.d.ts" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  base64url,
  createSessionTokenV2,
  readSessionToken,
  SESSION_MAX_AGE_S,
  sessionKeyTag,
  type TokenClaims,
} from '../src/lib/crypto';
import {
  checkSession,
  createSession,
  endByLogout,
  insertSessionFromCode,
  legacySessionId,
  listSessions,
  newSessionId,
  purgeSessions,
  renameSession,
  revokeOthers,
  revokeSession,
  TOUCH_INTERVAL_MS,
  touchSession,
} from '../src/lib/sessions';
import { createTestD1, MIGRATIONS_DIR, type SqliteD1 } from './sqliteD1';

const KEY = 'test-access-key-0123456789abcdef';
const TAG = 'tag-current0';
const DAY = 24 * 60 * 60 * 1000;
const MAX_AGE = SESSION_MAX_AGE_S * 1000;
const NOW = 1_800_000_000_000;
const DEVICE = { kind: 'browser' as const, os: 'Linux', label: 'Firefox' };

let sqlite: SqliteD1;
let db: D1Database;

beforeEach(() => {
  sqlite = createTestD1();
  db = sqlite as unknown as D1Database;
});

/** A device token as older servers issued them: no id, only the date, signed with the key. */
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

const v1 = (issuedAt: number): TokenClaims => ({ version: 1, issuedAt });
const check = (claims: TokenClaims, now = NOW) =>
  checkSession(db, claims, { keyTag: TAG, device: DEVICE, now });
const add = async (id: string, now = NOW, keyTag = TAG) => {
  await createSession(db, { ...DEVICE, id, keyTag }, now);
  return id;
};
const list = (currentId: string | null = null, now = NOW) => listSessions(db, TAG, currentId, now);
const ids = async (now = NOW) => (await list(null, now)).map((s) => s.id);
const addCode = (hash = 'hash', expiresAt = NOW + 1000, attempts = 0) =>
  sqlite
    .prepare('INSERT INTO pairing_codes (code_hash, expires_at, attempts) VALUES (?, ?, ?)')
    .bind(hash, expiresAt, attempts)
    .run();
const codes = () => sqlite.rows('SELECT code_hash FROM pairing_codes').length;
const cutoff = () => sqlite.rows(`SELECT value FROM meta WHERE key = 'v1_sessions_cutoff'`);

describe('tokens', () => {
  it('reads the claims of a v1 and a v2 token without looking at their age', async () => {
    expect(await readSessionToken(KEY, await legacyToken(1_000))).toEqual(v1(1_000));
    const id = newSessionId();
    expect(id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const token = await createSessionTokenV2(KEY, id);
    expect(token.startsWith(`v2.${id}.`)).toBe(true);
    expect(await readSessionToken(KEY, token)).toEqual({ version: 2, id });
  });

  it('rejects another key, a changed payload and any other shape', async () => {
    const old = await legacyToken(1_000);
    const token = await createSessionTokenV2(KEY, newSessionId());
    const signature = token.split('.')[2]!;
    const bad = [
      await createSessionTokenV2('another-key-0123456789abcdefgh', newSessionId()),
      old.replace('.1000.', '.2000.'),
      `v2.${newSessionId()}.${signature}`,
      `${token}.x`,
      `${token}x`,
      `v3.${newSessionId()}.${signature}`,
      `v1.1e3.${signature}`,
      KEY,
      '',
    ];
    for (const value of bad) expect(await readSessionToken(KEY, value), value).toBeNull();
  });

  it('tags each key with 12 stable characters', async () => {
    const tag = await sessionKeyTag(KEY);
    expect(tag).toHaveLength(12);
    expect(await sessionKeyTag(KEY)).toBe(tag);
    expect(await sessionKeyTag(`${KEY}x`)).not.toBe(tag);
  });

  it('derives a stable id from the issue time of a v1 token', async () => {
    const id = await legacySessionId(NOW);
    expect(id).toMatch(/^v1_[A-Za-z0-9_-]{22}$/);
    expect(await legacySessionId(NOW)).toBe(id);
    expect(await legacySessionId(NOW + 1)).not.toBe(id);
  });

  it('never stores the token or its signature', async () => {
    const old = await legacyToken(NOW);
    const id = newSessionId();
    const token = await createSessionTokenV2(KEY, id);
    const keyTag = await sessionKeyTag(KEY);
    await createSession(db, { ...DEVICE, id, keyTag }, NOW);
    await checkSession(db, (await readSessionToken(KEY, old))!, {
      keyTag,
      device: DEVICE,
      now: NOW,
    });
    const rows = sqlite.rows('SELECT * FROM sessions');
    expect(rows).toHaveLength(2);
    const stored = JSON.stringify(rows);
    for (const secret of [KEY, old, token, old.split('.')[2]!, token.split('.')[2]!]) {
      expect(stored).not.toContain(secret);
    }
    expect(stored).not.toContain(base64url(new TextEncoder().encode(KEY)));
  });
});

describe('migration', () => {
  it('can run twice', () => {
    const sql = readFileSync(join(MIGRATIONS_DIR, '0011_sessions.sql'), 'utf8');
    expect(() => sqlite.script(sql)).not.toThrow();
  });
});

describe('checkSession', () => {
  it('registers a v1 token once, also with two checks at the same time', async () => {
    const issuedAt = NOW - DAY;
    const results = await Promise.all([check(v1(issuedAt)), check(v1(issuedAt))]);
    const id = await legacySessionId(issuedAt);
    for (const result of results) expect(result).toMatchObject({ status: 'active', id });
    expect(results.map((r) => r.status === 'active' && r.touchDue).sort()).toEqual([false, true]);
    expect(await list()).toEqual([
      {
        id,
        name: null,
        ...DEVICE,
        createdAt: issuedAt,
        lastUsedAt: NOW,
        current: false,
      },
    ]);
  });

  it('rejects a v1 without a row that is too old or from the future', async () => {
    expect(await check(v1(NOW - MAX_AGE - 1))).toEqual({ status: 'invalid' });
    expect(await check(v1(NOW + 61_000))).toEqual({ status: 'invalid' });
    expect(await ids()).toEqual([]);
    expect(await check(v1(NOW + 30_000))).toMatchObject({ status: 'active' });
  });

  it('rejects a v2 token without a row', async () => {
    expect(await check({ version: 2, id: newSessionId() })).toEqual({ status: 'invalid' });
    expect(await ids()).toEqual([]);
  });

  it('asks for a touch once an hour', async () => {
    const id = await add('a');
    const claims: TokenClaims = { version: 2, id };
    expect(await check(claims, NOW + TOUCH_INTERVAL_MS - 1)).toEqual({
      status: 'active',
      id,
      touchDue: false,
    });
    expect(await check(claims, NOW + TOUCH_INTERVAL_MS)).toMatchObject({ touchDue: true });
  });

  it('counts the 400 days from the last use', async () => {
    const issuedAt = NOW - 300 * DAY;
    await check(v1(issuedAt));
    expect(await check(v1(issuedAt), NOW + MAX_AGE)).toMatchObject({ status: 'active' });
    expect(await check(v1(issuedAt), NOW + MAX_AGE + 1)).toEqual({ status: 'invalid' });
    expect(await ids(NOW + MAX_AGE + 1)).toEqual([]);
  });

  it('keeps answering revoked to a closed v1 and never registers it again', async () => {
    await check(v1(NOW - DAY));
    const id = await legacySessionId(NOW - DAY);
    await revokeSession(db, id, null, NOW);
    for (const later of [0, DAY, 30 * DAY]) {
      expect(await check(v1(NOW - DAY), NOW + later)).toEqual({ status: 'revoked' });
    }
    expect(await ids()).toEqual([]);
  });

  it('answers invalid, not revoked, after a logout', async () => {
    const id = await add('a');
    await endByLogout(db, id, NOW);
    expect(await check({ version: 2, id })).toEqual({ status: 'invalid' });
    await endByLogout(db, id, NOW + DAY);
    expect(sqlite.rows('SELECT ended_at, ended_reason FROM sessions')).toEqual([
      { ended_at: NOW, ended_reason: 'logout' },
    ]);
  });

  it('closes together two v1 tokens of the same millisecond', async () => {
    const first = await check(v1(NOW));
    const second = await check(v1(NOW));
    expect(first).toMatchObject({ status: 'active' });
    expect(second).toMatchObject({ status: 'active', id: (first as { id: string }).id });
    await revokeSession(db, (first as { id: string }).id, null, NOW);
    expect(await check(v1(NOW))).toEqual({ status: 'revoked' });
  });
});

describe('touchSession', () => {
  it('updates the last use and the key tag of an active session only', async () => {
    await add('a', NOW, 'old-tag');
    await add('b');
    await endByLogout(db, 'b', NOW);
    await touchSession(db, 'a', TAG, NOW + DAY);
    await touchSession(db, 'b', TAG, NOW + DAY);
    expect(sqlite.rows('SELECT key_tag, last_used_at FROM sessions ORDER BY id')).toEqual([
      { key_tag: TAG, last_used_at: NOW + DAY },
      { key_tag: TAG, last_used_at: NOW },
    ]);
  });
});

describe('insertSessionFromCode', () => {
  const insert = (hash: string) =>
    db.batch([insertSessionFromCode(db, { ...DEVICE, id: 'a', keyTag: TAG }, hash, 5, NOW)]);

  it('creates the session only for a live code', async () => {
    await addCode('expired', NOW);
    await addCode('exhausted', NOW + 1000, 5);
    for (const hash of ['missing', 'expired', 'exhausted']) await insert(hash);
    expect(await ids()).toEqual([]);
    await addCode('good');
    await insert('good');
    expect(await list('a')).toMatchObject([{ id: 'a', createdAt: NOW, current: true }]);
  });
});

describe('list and rename', () => {
  it('lists the active sessions of the current key, newest use first', async () => {
    await add('old', NOW - DAY);
    await add('new');
    await add('other-key', NOW, 'old-tag');
    await add('closed');
    await endByLogout(db, 'closed', NOW);
    await add('expired', NOW - MAX_AGE - 1);
    expect(await ids()).toEqual(['new', 'old']);
    expect((await list('old')).map((s) => s.current)).toEqual([false, true]);
  });

  it('lists at most 200', async () => {
    for (let i = 0; i < 205; i++) await add(`s${i}`, NOW - i);
    expect(await ids()).toHaveLength(200);
  });

  it('renames an active session and nothing else', async () => {
    await add('a');
    await add('b');
    await endByLogout(db, 'b', NOW);
    expect(await renameSession(db, 'a', 'Salón', 'a')).toMatchObject({
      id: 'a',
      name: 'Salón',
      current: true,
    });
    expect(await renameSession(db, 'b', 'Salón', 'a')).toBeNull();
    expect(await renameSession(db, 'none', 'Salón', null)).toBeNull();
  });
});

describe('revokeSession', () => {
  beforeEach(async () => {
    await add('a');
    await add('b');
    await addCode();
  });

  it('closes the session and drops the pairing codes', async () => {
    expect(await revokeSession(db, 'b', 'a', NOW)).toBe('ok');
    expect(await ids()).toEqual(['a']);
    expect(codes()).toBe(0);
    expect(await check({ version: 2, id: 'b' })).toEqual({ status: 'revoked' });
    expect(await revokeSession(db, 'b', 'a', NOW + DAY)).toBe('ok');
    expect(sqlite.rows(`SELECT ended_at FROM sessions WHERE id = 'b'`)).toEqual([
      { ended_at: NOW },
    ]);
  });

  it('reports an unknown session', async () => {
    expect(await revokeSession(db, 'none', 'a', NOW)).toBe('not_found');
  });

  it('changes nothing when the actor is no longer active', async () => {
    await endByLogout(db, 'a', NOW);
    expect(await revokeSession(db, 'b', 'a', NOW)).toBe('actor_inactive');
    expect(await ids()).toEqual(['b']);
    expect(codes()).toBe(1);
  });
});

describe('revokeOthers', () => {
  beforeEach(async () => {
    await add('a');
    await add('b');
    await add('c', NOW, 'old-tag');
    await addCode();
  });

  it('closes every other session, of any key, and drops the codes', async () => {
    expect(await revokeOthers(db, 'a', NOW)).toBe(2);
    expect(await ids()).toEqual(['a']);
    expect(codes()).toBe(0);
    expect(await check({ version: 2, id: 'c' })).toEqual({ status: 'revoked' });
    expect(await check({ version: 2, id: 'a' })).toMatchObject({ status: 'active' });
  });

  it('closes them all with the access key', async () => {
    expect(await revokeOthers(db, null, NOW)).toBe(3);
    expect(await ids()).toEqual([]);
  });

  it('revokes v1 tokens never seen, but not the one that asked', async () => {
    const mine = (await check(v1(NOW - DAY))) as { id: string };
    await revokeOthers(db, mine.id, NOW);
    expect(await check(v1(NOW - 2 * DAY))).toEqual({ status: 'revoked' });
    expect(await check(v1(NOW))).toEqual({ status: 'revoked' });
    expect(await check(v1(NOW - DAY))).toMatchObject({ status: 'active', id: mine.id });
    expect(await check(v1(NOW + 1), NOW + 1)).toMatchObject({ status: 'active' });
  });

  it('never moves the cutoff back', async () => {
    await revokeOthers(db, 'a', NOW);
    await revokeOthers(db, 'a', NOW - DAY);
    expect(cutoff()).toEqual([{ value: String(NOW) }]);
  });

  it('keeps the first one when a closed session tries it afterwards', async () => {
    await revokeOthers(db, 'a', NOW);
    await addCode();
    expect(await revokeOthers(db, 'b', NOW + 1)).toBeNull();
    expect(await revokeSession(db, 'a', 'b', NOW + 1)).toBe('actor_inactive');
    expect(await ids()).toEqual(['a']);
    expect(codes()).toBe(1);
    expect(cutoff()).toEqual([{ value: String(NOW) }]);
  });
});

describe('purgeSessions', () => {
  it('removes what was closed or unused for more than 401 days', async () => {
    await add('unused', NOW - 402 * DAY);
    await add('closed-long-ago', NOW - 500 * DAY);
    await endByLogout(db, 'closed-long-ago', NOW - 402 * DAY);
    await add('closed-recently', NOW - 500 * DAY);
    await endByLogout(db, 'closed-recently', NOW - DAY);
    await add('recent', NOW - 400 * DAY);
    await purgeSessions(db, NOW);
    expect(sqlite.rows('SELECT id FROM sessions ORDER BY id')).toEqual([
      { id: 'closed-recently' },
      { id: 'recent' },
    ]);
  });

  it('does not let a closed v1 register again', async () => {
    const issuedAt = NOW - DAY;
    await check(v1(issuedAt));
    await revokeSession(db, await legacySessionId(issuedAt), null, NOW);
    for (const days of [1, 399, 400, 401, 402, 900]) {
      await purgeSessions(db, NOW + days * DAY);
      expect((await check(v1(issuedAt), NOW + days * DAY)).status).not.toBe('active');
    }
    expect(sqlite.rows('SELECT id FROM sessions')).toEqual([]);
  });
});
