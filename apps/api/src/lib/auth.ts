import type { Context, MiddlewareHandler } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { SESSION_COOKIE } from '@aske/shared';
import type { AppEnv } from '../env';
import {
  readSessionToken,
  safeEqual,
  SESSION_MAX_AGE_S,
  sessionKeyTag,
  type TokenClaims,
} from './crypto';
import { deviceFromUserAgent } from './deviceInfo';
import { HttpError } from './http';
import { checkSession, touchSession } from './sessions';

/** Long random keys only: a short key would make the single-owner model guessable. */
export const MIN_KEY_LENGTH = 24;

export function getAccessKey(c: Context<AppEnv>): string {
  const key = c.env.ACCESS_KEY;
  if (!key || key.length < MIN_KEY_LENGTH) {
    // Fail closed: a missing secret must never mean "open to everyone".
    throw new HttpError(
      500,
      'not_configured',
      `ACCESS_KEY secret is missing or shorter than ${MIN_KEY_LENGTH} characters`,
    );
  }
  return key;
}

/** The app calls both when it opens; a slow answer of another route could bring back an old cookie. */
const COOKIE_RENEWAL_PATHS = new Set(['/api/auth/status', '/api/library']);

type TokenSource = 'bearer' | 'query' | 'cookie';

export type Auth =
  | { kind: 'key' }
  | {
      kind: 'session';
      id: string;
      keyTag: string;
      source: TokenSource;
      token: string;
      touchDue: boolean;
    };

export type AuthResult = Auth | { kind: 'revoked' } | { kind: 'unauthorized' };

export const sessionRevoked = () =>
  new HttpError(401, 'session_revoked', 'This session was closed from another device');

/** Fails closed: if D1 cannot tell whether a session is open, nobody gets in with it. */
export async function withSessions<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error('Sessions are unavailable', err);
    throw new HttpError(503, 'sessions_unavailable', 'Sessions cannot be checked right now');
  }
}

export function setSessionCookie(c: Context<AppEnv>, token: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    // Browsers treat http://localhost as secure, but curl does not: only
    // require HTTPS when we are actually served over HTTPS.
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Strict',
    path: '/',
    maxAge: SESSION_MAX_AGE_S,
  });
}

async function checkToken(
  c: Context<AppEnv>,
  key: string,
  token: string,
  claims: TokenClaims | null,
  source: TokenSource,
): Promise<AuthResult> {
  if (!claims) return { kind: 'unauthorized' };
  const keyTag = await sessionKeyTag(key);
  const device = deviceFromUserAgent(c.req.header('user-agent'));
  const check = await withSessions(() =>
    checkSession(c.env.DB, claims, { keyTag, device, now: Date.now() }),
  );
  if (check.status === 'revoked') return { kind: 'revoked' };
  if (check.status === 'invalid') return { kind: 'unauthorized' };
  return { kind: 'session', id: check.id, keyTag, source, token, touchDue: check.touchDue };
}

export async function authenticate(c: Context<AppEnv>): Promise<AuthResult> {
  const key = getAccessKey(c);
  const checkSigned = async (token: string, source: TokenSource) =>
    checkToken(c, key, token, await readSessionToken(key, token), source);

  // 1. CLI: the access key itself. 2. Apps on another origin (Android): a device token.
  const header = c.req.header('authorization');
  if (header?.startsWith('Bearer ')) {
    const bearer = header.slice('Bearer '.length).trim();
    const claims = await readSessionToken(key, bearer);
    if (claims) return checkToken(c, key, bearer, claims, 'bearer');
    return { kind: (await safeEqual(bearer, key)) ? 'key' : 'unauthorized' };
  }

  // 3. <audio src> cannot send headers, so media URLs may carry the device token.
  const queryToken = c.req.query('t');
  if (queryToken && new URL(c.req.url).pathname.startsWith('/media/')) {
    return checkSigned(queryToken, 'query');
  }

  // 4. Same-origin browser: HttpOnly cookie.
  const cookie = getCookie(c, SESSION_COOKIE);
  return cookie ? checkSigned(cookie, 'cookie') : { kind: 'unauthorized' };
}

/**
 * Records the use of a session, at most once per interval. A cookie is renewed at the same
 * time and only on some routes. A failure is logged and never blocks the request.
 */
export async function renewSession(c: Context<AppEnv>, auth: Auth): Promise<void> {
  if (auth.kind !== 'session' || !auth.touchDue) return;
  const isCookie = auth.source === 'cookie';
  if (isCookie && !(c.req.method === 'GET' && COOKIE_RENEWAL_PATHS.has(c.req.path))) return;
  try {
    await touchSession(c.env.DB, auth.id, auth.keyTag, Date.now());
  } catch (err) {
    console.error('Could not renew the session', err);
    return;
  }
  if (isCookie) setSessionCookie(c, auth.token);
}

/**
 * Single-owner authentication. There are no user accounts: either the
 * request carries the access key (CLI), a device token signed with it
 * (Android app, other origins) or the same token as a cookie (paired browser).
 * Each token belongs to a session that can be closed from another device.
 * Cookies are SameSite=Strict, so cross-site requests never carry them; device
 * tokens are only ever sent explicitly by our own app, so no CSRF token is needed.
 */
export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const auth = await authenticate(c);
  if (auth.kind === 'revoked') throw sessionRevoked();
  if (auth.kind === 'unauthorized') {
    throw new HttpError(401, 'unauthorized', 'This device is not paired');
  }
  c.set('auth', auth);
  await next();
  await renewSession(c, auth);
};
