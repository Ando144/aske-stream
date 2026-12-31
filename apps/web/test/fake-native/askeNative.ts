import type { AskeNativePlugin } from '../../src/native/askeNative';

declare global {
  interface Window {
    __savedFiles?: { fileName: string; mimeType: string; text: string }[];
    __sharedTexts?: string[];
    __sharedImages?: { base64: string; fileName: string }[];
    __watchingInterruption?: boolean;
    /** Tests: the app that cut the music has stopped sounding. */
    __endInterruption?: () => void;
    /** Tests: the headphones are unplugged. */
    __becomingNoisy?: () => void;
  }
}

let interruptionListener: (() => void) | undefined;
let noisyListener: (() => void) | undefined;

if (typeof window !== 'undefined') {
  window.__becomingNoisy = () => noisyListener?.();
  window.__endInterruption = () => {
    if (!window.__watchingInterruption) return;
    window.__watchingInterruption = false;
    interruptionListener?.();
  };
}

/** No-op stand-in for the native helper plugin. */
export const AskeNative: AskeNativePlugin = {
  appInfo: async () => ({
    version: 'fake',
    build: 0,
    canInstallUpdates: true,
    androidVersion: '16',
  }),
  keepAwake: async () => undefined,
  batteryStatus: async () => ({ unrestricted: false, powerSave: false, charging: false }),
  requestBatteryExemption: async () => undefined,
  storageInfo: async () => ({ freeBytes: 21_474_836_480, totalBytes: 128_849_018_880 }),
  downloadUpdate: async () => ({ path: '/fake.apk', bytes: 1 }),
  installUpdate: async () => undefined,
  openInstallSettings: async () => undefined,
  saveTextFile: async ({ fileName, mimeType, text }) => {
    (window.__savedFiles ??= []).push({ fileName, mimeType, text });
    return { where: 'downloads', fileName };
  },
  shareText: async ({ text }) => {
    (window.__sharedTexts ??= []).push(text);
  },
  shareImage: async ({ base64, fileName }) => {
    (window.__sharedImages ??= []).push({ base64, fileName });
  },
  watchInterruption: async ({ active }) => {
    window.__watchingInterruption = active;
  },
  addListener: async (event: string, listener: unknown) => {
    if (event === 'interruptionEnded') interruptionListener = listener as () => void;
    if (event === 'becomingNoisy') noisyListener = listener as () => void;
    return { remove: async () => undefined };
  },
};
