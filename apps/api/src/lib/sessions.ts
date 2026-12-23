import type { SessionInfo } from '@aske/shared';
import { base64url, SESSION_MAX_AGE_S, type TokenClaims } from './crypto';
import type { DeviceInfo } from './deviceInfo';

/** The last use is written at most this often per device, to spare D1 writes. */
export const TOUCH_INTERVAL_MS = 60 * 60 * 1000;
/** A session expires after this long without being used. */
const MAX_IDLE_MS = SESSION_MAX_AGE_S * 1000;
/** One day past expiry, so a purged v1 token is already too old to register again. */
const PURGE_AFTER_MS = MAX_IDLE_MS + 24 * 60 * 60 * 1000;
const CLOCK_SKEW_MS = 60_000;
const LIST_MAX = 200;
const CUTOFF_KEY = 'v1_sessions_cutoff';

const COLUMNS = 'id, key_tag, kind, os, label, created_at, last_used_at';
const INFO_COLUMNS = 'id, name, kind, os, label, created_at, last_used_at';
const READ_STATE = 'SELECT ended_at, ended_reason, last_used_at FROM sessions WHERE id = ?';
/** True when the actor is the access key (null) or a session that is still open. Binds it twice. */
export const ACTOR_ACTIVE =
  '(? IS NULL OR EXISTS (SELECT 1 FROM sessions WHERE id = ? AND ended_at IS NULL))';

export interface NewSession extends DeviceInfo {
  id: string;
  keyTag: string;
}

export type SessionCheck =
  | { status: 'active'; id: string; touchDue: boolean }
  | { status: 'revoked' }
  | { status: 'invalid' };

interface StateRow {
  ended_at: number | null;
  ended_reason: 'revoked' | 'logout' | null;
  last_used_at: number;
}

interface InfoRow {
  id: string;
  name: string | null;
  kind: SessionInfo['kind'];
  os: string;
  label: string;
  created_at: number;
  last_used_at: number;
}

interface CheckContext {
  keyTag: string;
  device: DeviceInfo;
  now: number;
}

export function newSessionId(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(16)));
}

/** A v1 token has no id, so it is derived from its payload: the same token, the same row. */
export async function legacySessionId(issuedAt: number): Promise<string> {
  const payload = new TextEncoder().encode(`v1.${issuedAt}`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  return `v1_${base64url(digest).slice(0, 22)}`;
}

function evaluate(id: string, row: StateRow, now: number): SessionCheck {
  if (row.ended_at !== null) {
    return { status: row.ended_reason === 'revoked' ? 'revoked' : 'invalid' };
  }
  if (now - row.last_used_at > MAX_IDLE_MS) return { status: 'invalid' };
  return { status: 'active', id, touchDue: now - row.last_used_at >= TOUCH_INTERVAL_MS };
}

/**
 * Creates the row of a v1 token the first time it is seen. The cutoff is checked in the same
 * statement, and a row that already exists (open or closed) is never overwritten.
 */
async function registerLegacy(
  db: D1Database,
  id: string,
  issuedAt: number,
  { keyTag, device, now }: CheckContext,
): Promise<SessionCheck> {
  const insert = db
    .prepare(
      `INSERT INTO sessions (${COLUMNS}) SELECT ?, ?, ?, ?, ?, ?, ?
       WHERE ? > COALESCE((SELECT CAST(value AS INTEGER) FROM meta WHERE key = ?), 0)
       ON CONFLICT (id) DO NOTHING`,
    )
    .bind(id, keyTag, device.kind, device.os, device.label, issuedAt, now, issuedAt, CUTOFF_KEY);
  const [inserted, read] = await db.batch<StateRow>([insert, db.prepare(READ_STATE).bind(id)]);
  const row = read!.results[0];
  if (!row) return { status: 'revoked' };
  if (inserted!.meta.changes > 0) return { status: 'active', id, touchDue: true };
  return evaluate(id, row, now);
}

/** Decides whether a token with a valid signature still opens the door. One read by primary key. */
export async function checkSession(
  db: D1Database,
  claims: TokenClaims,
  ctx: CheckContext,
): Promise<SessionCheck> {
  const id = claims.version === 2 ? claims.id : await legacySessionId(claims.issuedAt);
  const row = await db.prepare(READ_STATE).bind(id).first<StateRow>();
  if (row) return evaluate(id, row, ctx.now);
  if (claims.version === 2) return { status: 'invalid' };
  const age = ctx.now - claims.issuedAt;
  if (age > MAX_IDLE_MS || age < -CLOCK_SKEW_MS) return { status: 'invalid' };
  return registerLegacy(db, id, claims.issuedAt, ctx);
}

export async function touchSession(
  db: D1Database,
  id: string,
  keyTag: string,
  now: number,
): Promise<void> {
  await db
    .prepare('UPDATE sessions SET last_used_at = ?, key_tag = ? WHERE id = ? AND ended_at IS NULL')
    .bind(now, keyTag, id)
    .run();
}

const newSessionValues = (s: NewSession, now: number) =>
  [s.id, s.keyTag, s.kind, s.os, s.label, now, now] as const;

export async function createSession(db: D1Database, s: NewSession, now: number): Promise<void> {
  await db
    .prepare(`INSERT INTO sessions (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(...newSessionValues(s, now))
    .run();
}

/** Inserts the session only if the pairing code is still good: run it in the batch that spends it. */
export function insertSessionFromCode(
  db: D1Database,
  s: NewSession,
  codeHash: string,
  maxAttempts: number,
  now: number,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO sessions (${COLUMNS}) SELECT ?, ?, ?, ?, ?, ?, ? FROM pairing_codes
       WHERE code_hash = ? AND expires_at > ? AND attempts < ?`,
    )
    .bind(...newSessionValues(s, now), codeHash, now, maxAttempts);
}

export async function purgeSessions(db: D1Database, now: number): Promise<void> {
  await db
    .prepare('DELETE FROM sessions WHERE COALESCE(ended_at, last_used_at) < ?')
    .bind(now - PURGE_AFTER_MS)
    .run();
}

const toInfo = (row: InfoRow, currentId: string | null): SessionInfo => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  os: row.os,
  label: row.label,
  createdAt: row.created_at,
  lastUsedAt: row.last_used_at,
  current: row.id === currentId,
});

export async function listSessions(
  db: D1Database,
  keyTag: string,
  currentId: string | null,
  now: number,
): Promise<SessionInfo[]> {
  const { results } = await db
    .prepare(
      `SELECT ${INFO_COLUMNS} FROM sessions
       WHERE ended_at IS NULL AND key_tag = ? AND last_used_at >= ?
       ORDER BY last_used_at DESC LIMIT ?`,
    )
    .bind(keyTag, now - MAX_IDLE_MS, LIST_MAX)
    .all<InfoRow>();
  return results.map((row) => toInfo(row, currentId));
}

/** `name` must arrive already cleaned and validated. Null if there is no open session with `id`. */
export async function renameSession(
  db: D1Database,
  id: string,
  name: string,
  currentId: string | null,
): Promise<SessionInfo | null> {
  await db
    .prepare('UPDATE sessions SET name = ? WHERE id = ? AND ended_at IS NULL')
    .bind(name, id)
    .run();
  const row = await db
    .prepare(`SELECT ${INFO_COLUMNS} FROM sessions WHERE id = ? AND ended_at IS NULL`)
    .bind(id)
    .first<InfoRow>();
  return row ? toInfo(row, currentId) : null;
}

export async function revokeSession(
  db: D1Database,
  id: string,
  actorId: string | null,
  now: number,
): Promise<'ok' | 'not_found' | 'actor_inactive'> {
  const [state] = await db.batch<{ active: number; found: number }>([
    db
      .prepare(
        `SELECT ${ACTOR_ACTIVE} AS active,
         EXISTS (SELECT 1 FROM sessions WHERE id = ?) AS found`,
      )
      .bind(actorId, actorId, id),
    db
      .prepare(
        `DELETE FROM pairing_codes
         WHERE ${ACTOR_ACTIVE} AND EXISTS (SELECT 1 FROM sessions WHERE id = ?)`,
      )
      .bind(actorId, actorId, id),
    db
      .prepare(
        `UPDATE sessions SET ended_at = ?, ended_reason = 'revoked'
         WHERE id = ? AND ended_at IS NULL AND ${ACTOR_ACTIVE}`,
      )
      .bind(now, id, actorId, actorId),
  ]);
  const { active, found } = state!.results[0]!;
  if (!active) return 'actor_inactive';
  return found ? 'ok' : 'not_found';
}

/** Closes every other session and leaves out the v1 tokens issued so far that have no row yet. */
export async function revokeOthers(
  db: D1Database,
  actorId: string | null,
  now: number,
): Promise<number | null> {
  const [state, , , closed] = await db.batch<{ active: number }>([
    db.prepare(`SELECT ${ACTOR_ACTIVE} AS active`).bind(actorId, actorId),
    db.prepare(`DELETE FROM pairing_codes WHERE ${ACTOR_ACTIVE}`).bind(actorId, actorId),
    db
      .prepare(
        `INSERT INTO meta (key, value) SELECT ?, ? WHERE ${ACTOR_ACTIVE}
         ON CONFLICT (key) DO UPDATE SET value =
           CAST(MAX(CAST(value AS INTEGER), CAST(excluded.value AS INTEGER)) AS TEXT)`,
      )
      .bind(CUTOFF_KEY, String(now), actorId, actorId),
    db
      .prepare(
        `UPDATE sessions SET ended_at = ?, ended_reason = 'revoked'
         WHERE ended_at IS NULL AND (? IS NULL OR id <> ?) AND ${ACTOR_ACTIVE}`,
      )
      .bind(now, actorId, actorId, actorId, actorId),
  ]);
  return state!.results[0]!.active ? closed!.meta.changes : null;
}

export async function endByLogout(db: D1Database, id: string, now: number): Promise<void> {
  await db
    .prepare(
      `UPDATE sessions SET ended_at = ?, ended_reason = 'logout'
       WHERE id = ? AND ended_at IS NULL`,
    )
    .bind(now, id)
    .run();
}
