const encoder = new TextEncoder();

export function base64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (const b of arr) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmac(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return base64url(await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message)));
}

/**
 * Constant-time string comparison. Both inputs are hashed first so the
 * comparison loop always runs over 32 bytes, whatever the input lengths.
 */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const va = new Uint8Array(ha);
  const vb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < va.length; i++) diff |= va[i]! ^ vb[i]!;
  return diff === 0;
}

/** Sessions last about a year without use; re-pair the device after that. */
export const SESSION_MAX_AGE_S = 400 * 24 * 60 * 60;

export type TokenClaims = { version: 1; issuedAt: number } | { version: 2; id: string };

/** An HMAC-SHA256 in base64url is 43 characters, a session id of 16 bytes is 22. */
const V1_TOKEN = /^v1\.(\d{1,16})\.([A-Za-z0-9_-]{43})$/;
const V2_TOKEN = /^v2\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/;

/** `v2.<id>.<hmac>` — the id points to a row in `sessions`, so it can be revoked. */
export async function createSessionTokenV2(key: string, id: string): Promise<string> {
  const payload = `v2.${id}`;
  return `${payload}.${await hmac(key, payload)}`;
}

/** Checks format and signature only: expiry and revocation are decided by the session row. */
export async function readSessionToken(key: string, token: string): Promise<TokenClaims | null> {
  const v1 = V1_TOKEN.exec(token);
  const match = v1 ?? V2_TOKEN.exec(token);
  if (!match) return null;
  const [, value, signature] = match as unknown as [string, string, string];
  const expected = await hmac(key, token.slice(0, token.lastIndexOf('.')));
  if (!(await safeEqual(expected, signature))) return null;
  if (!v1) return { version: 2, id: value };
  const issuedAt = Number(value);
  return Number.isSafeInteger(issuedAt) ? { version: 1, issuedAt } : null;
}

/** Tells apart the sessions signed with the current key without storing anything secret. */
export async function sessionKeyTag(key: string): Promise<string> {
  return (await hmac(key, 'session-key-tag')).slice(0, 12);
}
