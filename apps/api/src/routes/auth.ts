import { Hono, type Context } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import { LIMITS, SESSION_COOKIE } from '@aske/shared';
import { normalizePairingCode } from '@aske/shared/pairing';
import type { AppEnv } from '../env';
import {
  authenticate,
  getAccessKey,
  renewSession,
  requireAuth,
  sessionRevoked,
  setSessionCookie,
  withSessions,
} from '../lib/auth';
import { createSessionTokenV2, safeEqual, sessionKeyTag } from '../lib/crypto';
import { deviceFromUserAgent } from '../lib/deviceInfo';
import { assertId, HttpError, notFound, readJson } from '../lib/http';
import { claimPairingCode, generatePairingCode, storePairingCode } from '../lib/pairing';
import {
  createSession,
  endByLogout,
  listSessions,
  newSessionId,
  purgeSessions,
  renameSession,
  revokeOthers,
  revokeSession,
  type NewSession,
} from '../lib/sessions';

const PairBody = z.union([
  z.object({ key: z.string().min(1).max(512) }),
  z.object({ code: z.string().min(1).max(64) }),
]);

/** Control and text direction characters could disguise a device in the list. */
const UNSAFE_NAME_CHARS = /[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu;

const RenameBody = z.object({
  name: z
    .string()
    .max(512)
    .transform((name) => name.replace(UNSAFE_NAME_CHARS, '').trim())
    .pipe(z.string().min(1).max(LIMITS.sessionNameMax)),
});

/** Checks the key or spends the code, and records the new session. */
async function openSession(
  c: Context<AppEnv>,
  body: z.infer<typeof PairBody>,
  expectedKey: string,
  session: NewSession,
): Promise<void> {
  if ('key' in body) {
    if (!(await safeEqual(body.key.trim(), expectedKey))) {
      throw new HttpError(401, 'invalid_key', 'The access key is not valid');
    }
    await withSessions(() => createSession(c.env.DB, session, Date.now()));
    return;
  }
  const code = normalizePairingCode(body.code);
  if (!code || !(await withSessions(() => claimPairingCode(c.env.DB, code, session)))) {
    throw new HttpError(401, 'invalid_code', 'The code is not valid or has expired');
  }
}

/** The session making the request, or null when it uses the access key. */
function actorId(c: Context<AppEnv>): string | null {
  const auth = c.get('auth');
  return auth.kind === 'session' ? auth.id : null;
}

const sessionParam = (c: Context<AppEnv>) => assertId(c.req.param('id'), 'Session');

export const authRoutes = new Hono<AppEnv>()
  .get('/status', async (c) => {
    const auth = await authenticate(c);
    // The cookie of a closed session is kept: the app asks again to confirm before wiping.
    if (auth.kind === 'revoked') return c.json({ paired: false, reason: 'session_revoked' });
    if (auth.kind === 'unauthorized') return c.json({ paired: false });
    await renewSession(c, auth);
    return c.json({ paired: true });
  })

  /**
   * Exchanges the access key (or a one-time pairing code) for a long-lived
   * session. Browsers on the same origin get it as an HttpOnly cookie; apps on
   * another origin (Android) use the returned `token` as a Bearer token.
   */
  .post('/pair', async (c) => {
    const body = await readJson(c, PairBody);
    // Resolved before touching the database so a missing secret fails closed.
    const expected = getAccessKey(c);
    const session: NewSession = {
      ...deviceFromUserAgent(c.req.header('user-agent')),
      id: newSessionId(),
      keyTag: await sessionKeyTag(expected),
    };
    await openSession(c, body, expected, session);
    try {
      await purgeSessions(c.env.DB, Date.now());
    } catch (err) {
      console.error('Could not purge old sessions', err);
    }
    const token = await createSessionTokenV2(expected, session.id);
    setSessionCookie(c, token);
    return c.json({ paired: true, token });
  })

  /** One active code, valid 10 minutes, to link another device without typing the key. */
  .post('/pairing-codes', requireAuth, async (c) => {
    const code = generatePairingCode();
    const expiresAt = await withSessions(() => storePairingCode(c.env.DB, code, actorId(c)));
    if (expiresAt === null) throw sessionRevoked();
    return c.json({ code, expiresAt }, 201);
  })

  .get('/sessions', requireAuth, async (c) => {
    const keyTag = await sessionKeyTag(getAccessKey(c));
    const sessions = await withSessions(() =>
      listSessions(c.env.DB, keyTag, actorId(c), Date.now()),
    );
    return c.json({ sessions });
  })

  .patch('/sessions/:id', requireAuth, async (c) => {
    const id = sessionParam(c);
    const { name } = await readJson(c, RenameBody);
    const session = await withSessions(() => renameSession(c.env.DB, id, name, actorId(c)));
    if (!session) throw notFound('Session');
    return c.json(session);
  })

  .delete('/sessions/:id', requireAuth, async (c) => {
    const id = sessionParam(c);
    if (id === actorId(c)) {
      throw new HttpError(400, 'current_session', 'Log out to close this session');
    }
    const result = await withSessions(() => revokeSession(c.env.DB, id, actorId(c), Date.now()));
    if (result === 'actor_inactive') throw sessionRevoked();
    if (result === 'not_found') throw notFound('Session');
    return c.body(null, 204);
  })

  .post('/sessions/close-others', requireAuth, async (c) => {
    const closed = await withSessions(() => revokeOthers(c.env.DB, actorId(c), Date.now()));
    if (closed === null) throw sessionRevoked();
    return c.json({ closed });
  })

  .post('/logout', async (c) => {
    try {
      const auth = await authenticate(c);
      if (auth.kind === 'session') await endByLogout(c.env.DB, auth.id, Date.now());
    } catch (err) {
      // The device forgets its token anyway: logging out must not depend on D1.
      console.error('Could not close the session', err);
    }
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.json({ paired: false });
  });
