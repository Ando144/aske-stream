import { normalizePairingCode } from '@aske/shared/pairing';
import { create } from 'zustand';
import { api, ApiError, configureApi, onUnauthorized } from '../api/client';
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

export const useSetup = create<SetupState>((set, get) => {
  /** Saves and starts using a configuration. */
  function use(config: SetupConfig) {
    savePref(STORAGE_KEY, config);
    if (config.cloudflare) {
      savePref(CLOUDFLARE_KEY, config.cloudflare);
      set({ savedCloudflare: config.cloudflare });
    }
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

  return {
    status: 'loading',
    config: null,
    sameOriginApi: false,
    changing: false,
    savedCloudflare: null,
    pairNeedsAddress: false,

    async init() {
      const saved = loadValue<SetupConfig | null>(STORAGE_KEY, null);
      const savedCloudflare =
        loadValue<CloudflareConnection | null>(CLOUDFLARE_KEY, null) ?? saved?.cloudflare ?? null;
      set({ savedCloudflare });
      if (saved) {
        apply(saved);
        set({ config: saved });
        if (saved.home !== 'cloudflare') {
          // Do not make the user wait for the network: the library is local.
          set({ status: 'ready' });
          set({ sameOriginApi: await hasSameOriginApi() });
          return;
        }
        try {
          const { paired } = await withTimeout(api.status(), BOOT_TIMEOUT_MS);
          set({ status: paired ? 'ready' : 'pair', sameOriginApi: !saved.cloudflare?.baseUrl });
        } catch (err) {
          // Offline or too slow: trust the saved configuration so downloaded music keeps playing.
          const offline = isTimeout(err) || (err instanceof ApiError && err.status === 0);
          set({ status: offline ? 'ready' : 'pair' });
        }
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
          if ((await api.status()).paired) {
            use({ home: 'cloudflare', cloudflare: candidate });
            return;
          }
        } catch (err) {
          // Offline with a connection that worked before: use it, it reconnects by itself.
          if (savedCloudflare && err instanceof ApiError && err.status === 0) {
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
      set({ status: get().config?.home === 'cloudflare' ? 'ready' : 'pair' });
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
