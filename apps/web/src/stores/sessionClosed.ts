import { apiFor, onSessionRevoked, type ApiTarget } from '../api/client';
import { t } from '../i18n';
import { BOOT_TIMEOUT_MS, withTimeout } from '../lib/timeout';
import { wipeCloudflareCopy } from '../offline/cloudflareWipe';
import {
  askToPairAgain,
  dropClosedConnection,
  loadClosedSession,
  setClosedSession,
  useSetup,
  type CloudflareConnection,
} from './setup';
import { toast } from './ui';

/** One at a time: every request of a closed session brings its own notice. */
let busy = false;

const address = (baseUrl: string) => baseUrl.replace(/\/+$/, '');

/** The connections in use or saved that are the one the notice is about. */
function matching(conn: ApiTarget): CloudflareConnection[] {
  const { config, savedCloudflare } = useSetup.getState();
  return [config?.cloudflare, savedCloudflare].filter(
    (own): own is CloudflareConnection =>
      !!own && address(own.baseUrl) === address(conn.baseUrl) && own.token === conn.token,
  );
}

/** A second answer from the server. Anything but a clear one leaves everything as it is. */
async function confirm(conn: ApiTarget) {
  try {
    return await withTimeout(apiFor(conn).status(), BOOT_TIMEOUT_MS);
  } catch (err) {
    console.warn('Could not confirm that the session was closed', err);
    return null;
  }
}

async function deleteCopy(homeIsCloudflare: boolean): Promise<void> {
  try {
    await wipeCloudflareCopy(homeIsCloudflare);
  } catch (err) {
    // The mark stays 'pending', so the next start tries again.
    console.error('Could not delete the Cloudflare copy', err);
    return;
  }
  // Paired again while deleting: there is nothing left to tell.
  if (useSetup.getState().closedSession === null) return;
  if (homeIsCloudflare) {
    setClosedSession('wiped');
  } else {
    toast(t('sessionClosed.toast'));
    setClosedSession(null);
  }
}

async function handle(conn: ApiTarget): Promise<void> {
  const before = matching(conn);
  if (!before.length) return;
  const auth = await confirm(conn);
  if (!auth || auth.paired) return;
  // Pairing again replaces these objects, even when address and token look the same.
  if (!matching(conn).some((own) => before.includes(own))) return;
  if (auth.reason !== 'session_revoked') {
    askToPairAgain();
    return;
  }
  const homeIsCloudflare = useSetup.getState().config?.home === 'cloudflare';
  setClosedSession('pending');
  dropClosedConnection();
  await deleteCopy(homeIsCloudflare);
}

async function exclusively(task: () => Promise<void>): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    await task();
  } finally {
    busy = false;
  }
}

/** Reacts when another device closes this session. Call before init(). */
export function startSessionWatch(): () => void {
  const stop = onSessionRevoked((conn) => void exclusively(() => handle(conn)));
  const { mark, homeIsCloudflare } = loadClosedSession();
  useSetup.setState({ closedSession: mark });
  // The app closed halfway through: finish now, with or without a connection.
  if (mark === 'pending') void exclusively(() => deleteCopy(homeIsCloudflare));
  return stop;
}
