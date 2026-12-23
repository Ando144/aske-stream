import {
  missingWorkerFeatures,
  WORKER_FEATURES,
  workerHas,
  type WorkerFeature,
} from '@aske/shared/workerFeatures';
import { isServerOutdated } from '@aske/shared/version';
import { create } from 'zustand';
import { api } from '../api/client';
import { loadValue, savePref } from '../lib/storage';
import { useSetup } from './setup';

const VERSION_KEY = 'server-version';
const DISMISSED_KEY = 'server-update-dismissed-v2';

interface ServerUpdateState {
  /** Last Worker version seen (persisted); null = never known. */
  serverVersion: string | null;
  /** Features missing by version or detected at runtime, in display order. */
  missing: WorkerFeature[];
  /** Features found missing at runtime by `markOutdated(feature)`. */
  detected: WorkerFeature[];
  /** The Worker is older than this app, regardless of the banner dismissal (for Settings). */
  behind: boolean;
  /** Show the top banner: something is missing and it was not dismissed for this list. */
  outdated: boolean;
  /** `missing.join(',')` at the moment the user closed the banner. */
  dismissedKey: string | null;
  check(): Promise<void>;
  /** The server answered like an old version; with a feature, that one is missing. */
  markOutdated(feature?: WorkerFeature): void;
  dismiss(): void;
}

function computeMissing(version: string | null, detected: WorkerFeature[]): WorkerFeature[] {
  // A feature this app does not ship yet cannot be missed. Runtime detections always count.
  const byVersion = missingWorkerFeatures(version).filter((f) => workerHas(__APP_VERSION__, f));
  return WORKER_FEATURES.filter((f) => byVersion.includes(f) || detected.includes(f));
}

function isBehind(version: string | null): boolean {
  return version !== null && isServerOutdated(version, __APP_VERSION__);
}

/** True only if `missing` has a feature that was not in the closed list (comma separated). */
export function hasNewMissing(missing: WorkerFeature[], dismissedKey: string | null): boolean {
  const known = new Set(dismissedKey ? dismissedKey.split(',') : []);
  return missing.some((f) => !known.has(f));
}

function derive(version: string | null, detected: WorkerFeature[], dismissedKey: string | null) {
  const missing = computeMissing(version, detected);
  return { missing, outdated: hasNewMissing(missing, dismissedKey) };
}

const initialVersion = loadValue<string | null>(VERSION_KEY, null);
const initialDismissed = loadValue<string | null>(DISMISSED_KEY, null);

export const useServerUpdate = create<ServerUpdateState>((set, get) => ({
  serverVersion: initialVersion,
  detected: [],
  behind: isBehind(initialVersion),
  dismissedKey: initialDismissed,
  ...derive(initialVersion, [], initialDismissed),

  async check() {
    if (useSetup.getState().config?.home !== 'cloudflare') {
      savePref(VERSION_KEY, null);
      set({ serverVersion: null, detected: [], behind: false, missing: [], outdated: false });
      return;
    }
    try {
      const { version } = await api.health();
      const serverVersion = version || '0.0.0';
      savePref(VERSION_KEY, serverVersion);
      const { detected, dismissedKey } = get();
      set({
        serverVersion,
        behind: isBehind(serverVersion),
        ...derive(serverVersion, detected, dismissedKey),
      });
    } catch {
      // Offline or unreachable: keep what we knew; the next check will try again.
    }
  },

  markOutdated(feature) {
    const { serverVersion, dismissedKey } = get();
    const detected =
      feature && !get().detected.includes(feature) ? [...get().detected, feature] : get().detected;
    set({ behind: true, detected, ...derive(serverVersion, detected, dismissedKey) });
  },

  dismiss() {
    const dismissedKey = get().missing.join(',');
    savePref(DISMISSED_KEY, dismissedKey);
    set({ dismissedKey, outdated: false });
  },
}));
