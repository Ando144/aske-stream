import { normalizePairingCode } from '@aske/shared/pairing';
import { create } from 'zustand';
import {
  api,
  ApiError,
  configureApi,
  notifySessionRevoked,
  onUnauthorized,
  type ApiTarget,
  type AuthStatus,
} from '../api/client';
import { BOOT_GRACE_MS } from '../lib/boot';
import { loadValue, savePref } from '../lib/storage';
import { BOOT_TIMEOUT_MS, isTimeout, withTimeout } from '../lib/timeout';
import { kvGet } from '../offline/db';
import { driveAvailable, getDriveToken, signOutDrive } from '../storage/drive/auth';
import { driveHome, driveQuota, flushDrive, resetDriveState } from '../storage/drive/home';
import { cloudflareHome, deviceHome } from '../storage/homes';
import type { HomeKind, LibraryHome } from '../storage/types';

/**
 * Which storage this installation uses. Replaces v1's "is this device
 * paired?" — Cloudflare is now one option among several.
 */
export interface CloudflareConnection {
  /** '' = this web app is served by the instance itself. */
  baseUrl: string;
  /** Device token for another origin; same origin uses the HttpOnly cookie instead. */
  token: string | null;
}

export interface SetupConfig {
  home: HomeKind;
  /** Only for the Cloudflare home. */
  cloudflare?: CloudflareConnection;
}

type Status = 'loading' | 'choose' | 'pair' | 'ready' | 'cloudflareSetup';

/** Another device closed this session: is its offline copy still being deleted here? */
export type ClosedSession = 'pending' | 'wiped';

interface SetupState {
  status: Status;
  config: SetupConfig | null;
  /** True when this web app is served by an aske-stream Worker (pairing here is possible). */
  sameOriginApi: boolean;
  /**
   * The user opened the storage choice from Settings: the current storage
   * stays in use until they pick another one, and they can go back.
   */
  changing: boolean;
  /**
   * Last working Cloudflare connection, kept while another storage is in
   * use so coming back to Cloudflare never asks for the key again.
   * Only "Unpair" forgets it.
   */
  savedCloudflare: CloudflareConnection | null;
  /** Set from the moment this session is found closed until Cloudflare is used again. */
  closedSession: ClosedSession | null;
  /** True while pairing must use the other device's address (QR or link), never the same origin. */
  pairNeedsAddress: boolean;
  init: () => Promise<void>;
  chooseDevice: () => void;
  /**
   * Opens Google's "allow access" window (must be called right after a tap)
   * and starts using Google Drive.
   */
  chooseDrive: () => Promise<void>;
  /** Forgets the Google account on this device. Nothing in Drive is deleted. */
  disconnectDrive: () => Promise<void>;
  /** Reuses the saved connection when it still works; otherwise asks for the key. */
  chooseCloudflare: () => Promise<void>;
  connectCloudflare: (key: string, baseUrl?: string) => Promise<void>;
  /** Same as connectCloudflare but with a one-time pairing code instead of the key. */
  connectWithCode: (code: string, baseUrl?: string) => Promise<void>;
  /** From Settings: shows the storage choice without leaving the current storage. */
  changeStorage: () => void;
  /** Leaves the storage choice and keeps everything as it was. */
  cancelChange: () => void;
  /** Opens the pairing screen for "my music is on another device". From Settings keeps `changing`. */
  pairFromOtherDevice: () => void;
  /** From the key screen back to the storage choice. */
  backToChoice: () => void;
  /** Opens the "set up Cloudflare for me" assistant; remembers where to come back to. */
  openCloudflareSetup: () => void;
  /** Leaves the assistant: back to the key screen, or to the app if already connected. */
  closeCloudflareSetup: () => void;
  /** Signs out of Cloudflare and forgets the connection on this device. */
  unpair: () => Promise<void>;
}

const STORAGE_KEY = 'setup';
const CLOUDFLARE_KEY = 'cloudflare-connection';
const CLOSED_KEY = 'session-closed';
export const DRIVE_EMAIL_KEY = 'drive-email';

function apply(config: SetupConfig | null) {
  if (config?.home === 'cloudflare' && config.cloudflare) {
    configureApi(config.cloudflare.baseUrl, config.cloudflare.token);
  } else {
    configureApi('', null);
  }
}

async function hasSameOriginApi(): Promise<boolean> {
  try {
    return (await withTimeout(api.health(), BOOT_TIMEOUT_MS)).ok === true;
  } catch {
    return false;
  }
}

/** True when the server says this connection was closed from another device. */
function reportIfRevoked(auth: AuthStatus, conn: ApiTarget | undefined): boolean {
  if (auth.reason !== 'session_revoked') return false;
  if (conn) notifySessionRevoked(conn);
  return true;
}

/** No answer, or a server in trouble: neither says anything about this session. */
function isTemporary(err: unknown): boolean {
  return isTimeout(err) || (err instanceof ApiError && (err.status === 0 || err.status >= 500));
}

/** What localStorage knows before init(): used to finish an interrupted delete. */
export function loadClosedSession(): { mark: ClosedSession | null; homeIsCloudflare: boolean } {
  return {
    mark: loadValue<ClosedSession | null>(CLOSED_KEY, null),
    homeIsCloudflare: loadValue<SetupConfig | null>(STORAGE_KEY, null)?.home === 'cloudflare',
  };
}

export function setClosedSession(mark: ClosedSession | null): void {
  savePref(CLOSED_KEY, mark);
  useSetup.setState({ closedSession: mark });
}

/** Asks to pair again, without forgetting anything. Only matters while Cloudflare is in use. */
export function askToPairAgain(): void {
  if (useSetup.getState().config?.home !== 'cloudflare') return;
  useSetup.setState({ status: 'pair', changing: false });
}

/** Forgets a dead connection; the address stays, to pair with the same server again. */
export function dropClosedConnection(): void {
  const { config } = useSetup.getState();
  savePref(CLOUDFLARE_KEY, null);
  useSetup.setState({ savedCloudflare: null });
  if (config?.home !== 'cloudflare') return;
  const baseUrl = config.cloudflare?.baseUrl ?? '';
  const bare: SetupConfig = { home: 'cloudflare', cloudflare: { baseUrl, token: null } };
  savePref(STORAGE_KEY, bare);
  apply(bare);
  useSetup.setState({ config: bare });
  askToPairAgain();
}

type SavedCloudflare = Extract<Status, 'ready' | 'pair'>;

/** Is this device still connected? Never rejects. */
async function checkSavedCloudflare(saved: SetupConfig): Promise<SavedCloudflare> {
  try {
    const auth = await withTimeout(api.status(), BOOT_TIMEOUT_MS);
    reportIfRevoked(auth, saved.cloudflare);
    return auth.paired ? 'ready' : 'pair';
  } catch (err) {
    // Offline, too slow or failing: trust the saved configuration so downloaded music plays.
    return isTemporary(err) ? 'ready' : 'pair';
  }
}

/** Resolves after a short wait, and only if there is a library on this device to show. */
function slowAnswerWithCopy(): Promise<'slow'> {
  return new Promise((resolve) => {
    setTimeout(() => {
      kvGet('library:cloudflare')
        .then((copy) => copy && resolve('slow'))
        .catch((err: unknown) => console.warn('Could not look for the saved library', err));
    }, BOOT_GRACE_MS);
  });
}

export const useSetup = create<SetupState>((set, get) => {
  /** Saves and starts using a configuration. */
  function use(config: SetupConfig) {
    savePref(STORAGE_KEY, config);
    if (config.cloudflare) {
      savePref(CLOUDFLARE_KEY, config.cloudflare);
      set({ savedCloudflare: config.cloudflare });
    }
    // Using Cloudflare again ends the notice; another storage only once the copy is gone.
    if (config.home === 'cloudflare' || get().closedSession === 'wiped') setClosedSession(null);
    apply(config);
    set({ config, status: 'ready', changing: false, pairNeedsAddress: false });
  }

  /** Pairs against `baseUrl` with the given credential and starts using it; reverts on failure. */
  async function connect(pairCall: () => Promise<{ token: string }>, baseUrl: string) {
    configureApi(baseUrl, null);
    try {
      const { token } = await pairCall();
      // Same origin: the HttpOnly cookie is enough. Other origin: keep the device token.
      use({ home: 'cloudflare', cloudflare: { baseUrl, token: baseUrl ? token : null } });
    } catch (err) {
      apply(get().config);
      throw err;
    }
  }

  /** Start-up with Cloudflare in use: is this device still connected? */
  async function openSavedCloudflare(saved: SetupConfig) {
    const sameOriginApi = !saved.cloudflare?.baseUrl;
    if (get().closedSession) {
      set({ status: 'pair', sameOriginApi });
      return;
    }
    const check = checkSavedCloudflare(saved);
    const first = await Promise.race([check, slowAnswerWithCopy()]);
    if (first !== 'slow') {
      set({ status: first, sameOriginApi });
      return;
    }
    // The saved library opens now; only a clear "no" from the server takes it away later.
    set({ status: 'ready', sameOriginApi });
    if ((await check) === 'pair' && get().config === saved) askToPairAgain();
  }

  return {
    status: 'loading',
    config: null,
    sameOriginApi: false,
    changing: false,
    savedCloudflare: null,
    closedSession: null,
    pairNeedsAddress: false,

    async init() {
      const saved = loadValue<SetupConfig | null>(STORAGE_KEY, null);
      const closedSession = loadClosedSession().mark;
      // A closed session's connection was forgotten on purpose: do not take it back from setup.
      const savedCloudflare =
        loadValue<CloudflareConnection | null>(CLOUDFLARE_KEY, null) ??
        (closedSession ? null : saved?.cloudflare) ??
        null;
      set({ savedCloudflare, closedSession });
      if (saved) {
        apply(saved);
        set({ config: saved });
        if (saved.home !== 'cloudflare') {
          // Do not make the user wait for the network: the library is local.
          set({ status: 'ready' });
          set({ sameOriginApi: await hasSameOriginApi() });
          return;
        }
        await openSavedCloudflare(saved);
        return;
      }

      // First run — or an installation from v1, which was always "Cloudflare, same origin".
      configureApi('', null);
      const sameOriginApi = await hasSameOriginApi();
      set({ sameOriginApi });
      if (sameOriginApi) {
        try {
          if ((await withTimeout(api.status(), BOOT_TIMEOUT_MS)).paired) {
            use({ home: 'cloudflare', cloudflare: { baseUrl: '', token: null } });
            return;
          }
        } catch {
          // fall through to the choice
        }
      } else if (await kvGet<boolean>('paired')) {
        // v1 installation opened while offline
        const config: SetupConfig = {
          home: 'cloudflare',
          cloudflare: { baseUrl: '', token: null },
        };
        set({ config, status: 'ready' });
        return;
      }
      set({ status: 'choose' });
    },

    chooseDevice() {
      void flushDrive().catch(() => undefined);
      use({ home: 'device' });
    },

    async chooseDrive() {
      const { config, changing } = get();
      if (config?.home === 'drive' && changing) {
        get().cancelChange();
        return;
      }
      if (!driveAvailable()) throw new Error('drive_unavailable');
      await getDriveToken(true);
      // Another Google account than last time: its library is a different one.
      const { email } = await driveQuota().catch(() => ({ email: '' }));
      const previous = loadValue<string>(DRIVE_EMAIL_KEY, '');
      if (email && previous && email !== previous) await resetDriveState();
      if (email) savePref(DRIVE_EMAIL_KEY, email);
      use({ home: 'drive' });
    },

    async disconnectDrive() {
      await flushDrive().catch(() => undefined);
      await signOutDrive();
      await resetDriveState();
      savePref(DRIVE_EMAIL_KEY, '');
      if (get().config?.home === 'drive') {
        savePref(STORAGE_KEY, null);
        set({ config: null, status: 'choose', changing: false });
      }
    },

    async chooseCloudflare() {
      void flushDrive().catch(() => undefined);
      const { config, savedCloudflare, sameOriginApi } = get();
      if (config?.home === 'cloudflare' && get().changing) {
        get().cancelChange();
        return;
      }
      // Same origin: the session cookie may still be valid even with nothing saved.
      const candidate = savedCloudflare ?? (sameOriginApi ? { baseUrl: '', token: null } : null);
      if (candidate) {
        configureApi(candidate.baseUrl, candidate.token);
        try {
          const auth = await api.status();
          if (!reportIfRevoked(auth, candidate) && auth.paired) {
            use({ home: 'cloudflare', cloudflare: candidate });
            return;
          }
        } catch (err) {
          // No internet or the server fails for now: use the saved connection, it recovers by itself.
          if (savedCloudflare && isTemporary(err)) {
            use({ home: 'cloudflare', cloudflare: candidate });
            return;
          }
        }
      }
      set({ status: 'pair' });
    },

    async connectCloudflare(key, baseUrl = '') {
      await connect(() => api.pair(key), baseUrl);
    },

    async connectWithCode(code, baseUrl = '') {
      const normalized = normalizePairingCode(code);
      if (!normalized) throw new ApiError(401, 'invalid_code', 'Invalid pairing code');
      await connect(() => api.pairWithCode(normalized), baseUrl);
    },

    changeStorage() {
      set({ status: 'choose', changing: true });
    },

    cancelChange() {
      apply(get().config);
      set({
        status: get().config ? 'ready' : 'choose',
        changing: false,
        pairNeedsAddress: false,
      });
    },

    backToChoice() {
      apply(get().config);
      set({ status: 'choose', pairNeedsAddress: false });
    },

    pairFromOtherDevice() {
      set({
        status: 'pair',
        pairNeedsAddress: true,
        changing: get().changing || get().status === 'ready',
      });
    },

    openCloudflareSetup() {
      set({ status: 'cloudflareSetup' });
    },

    closeCloudflareSetup() {
      apply(get().config);
      const connected = get().config?.home === 'cloudflare' && !get().closedSession;
      set({ status: connected ? 'ready' : 'pair' });
    },

    async unpair() {
      const conn = get().savedCloudflare ?? get().config?.cloudflare;
      if (conn) {
        configureApi(conn.baseUrl, conn.token);
        await api.logout().catch(() => undefined);
      }
      savePref(CLOUDFLARE_KEY, null);
      set({ savedCloudflare: null });
      if (get().config?.home === 'cloudflare') {
        savePref(STORAGE_KEY, null);
        configureApi('', null);
        set({ config: null, status: 'choose', changing: false });
      } else {
        apply(get().config);
      }
    },
  };
});

/** The library home currently in use. */
export function getHome(): LibraryHome {
  const home = useSetup.getState().config?.home;
  return home === 'cloudflare' ? cloudflareHome : home === 'drive' ? driveHome : deviceHome;
}

onUnauthorized(() => {
  if (useSetup.getState().config?.home === 'cloudflare') {
    useSetup.setState({ status: 'pair', changing: false });
  }
});
