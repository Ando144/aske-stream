import {
  PAIRING_CODE_ALPHABET,
  PAIRING_CODE_LENGTH,
  PAIRING_CODE_TTL_MS,
  PAIRING_MAX_ATTEMPTS,
} from '@aske/shared/pairing';
import { insertSessionFromCode, type NewSession } from './sessions';

/** Largest multiple of the alphabet size that fits in a byte: avoids modulo bias. */
const UNBIASED_LIMIT = 256 - (256 % PAIRING_CODE_ALPHABET.length);

export function generatePairingCode(): string {
  let code = '';
  while (code.length < PAIRING_CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(PAIRING_CODE_LENGTH))) {
      if (byte < UNBIASED_LIMIT && code.length < PAIRING_CODE_LENGTH) {
        code += PAIRING_CODE_ALPHABET[byte % PAIRING_CODE_ALPHABET.length];
      }
    }
  }
  return code;
}

/** Codes are stored hashed, so a leaked database does not reveal usable codes. */
export async function hashPairingCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** True when the actor is the access key (null) or a session that is still open. Binds it twice. */
const ACTOR_ACTIVE =
  '(? IS NULL OR EXISTS (SELECT 1 FROM sessions WHERE id = ? AND ended_at IS NULL))';

/**
 * Replaces any previous code: only one is active at a time. Returns its expiry, or null if the
 * session asking for it (`actorId`, null for the access key) is no longer open.
 */
export async function storePairingCode(
  db: D1Database,
  code: string,
  actorId: string | null,
  now = Date.now(),
): Promise<number | null> {
  const expiresAt = now + PAIRING_CODE_TTL_MS;
  const hash = await hashPairingCode(code);
  const [, inserted] = await db.batch([
    db.prepare(`DELETE FROM pairing_codes WHERE ${ACTOR_ACTIVE}`).bind(actorId, actorId),
    db
      .prepare(
        `INSERT INTO pairing_codes (code_hash, expires_at) SELECT ?, ? WHERE ${ACTOR_ACTIVE}`,
      )
      .bind(hash, expiresAt, actorId, actorId),
  ]);
  return inserted!.meta.changes > 0 ? expiresAt : null;
}

/**
 * Consumes a code (single use) and creates its session in the same transaction, so a code is
 * never spent without a session. On failure, counts the attempt against the active codes and
 * drops the expired or exhausted ones.
 */
export async function claimPairingCode(
  db: D1Database,
  code: string,
  session: NewSession,
  now = Date.now(),
): Promise<boolean> {
  const hash = await hashPairingCode(code);
  const [, , created] = await db.batch([
    insertSessionFromCode(db, session, hash, PAIRING_MAX_ATTEMPTS, now),
    db
      .prepare(
        'DELETE FROM pairing_codes WHERE code_hash = ? AND EXISTS (SELECT 1 FROM sessions WHERE id = ?)',
      )
      .bind(hash, session.id),
    db.prepare('SELECT id FROM sessions WHERE id = ?').bind(session.id),
  ]);
  if (created!.results.length > 0) return true;
  await db.batch([
    db.prepare('UPDATE pairing_codes SET attempts = attempts + 1 WHERE expires_at > ?').bind(now),
    db
      .prepare('DELETE FROM pairing_codes WHERE attempts >= ? OR expires_at <= ?')
      .bind(PAIRING_MAX_ATTEMPTS, now),
  ]);
  return false;
}
