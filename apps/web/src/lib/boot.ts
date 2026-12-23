import type { ConnectionStatus } from '../stores/connectivity';

/** Without a storage chosen yet there is nothing to show meanwhile. */
export const BOOT_MAX_WAIT_MS = 5000;
/** With a library to show. It fits inside the opening animation, so waiting this long is free. */
export const BOOT_GRACE_MS = 1000;

/** True when the app can be shown; lib/bootSplash.ts adds the minimum time on screen. */
export function bootReady(s: {
  setupLoading: boolean;
  /** A storage is already in use: its library opens while the connection is still checked. */
  hasHome: boolean;
  elapsedMs: number;
  connection: ConnectionStatus;
}): boolean {
  if (s.setupLoading) return false;
  if (s.connection !== 'checking') return true;
  return s.elapsedMs >= (s.hasHome ? BOOT_GRACE_MS : BOOT_MAX_WAIT_MS);
}
