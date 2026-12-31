import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** Our own small native plugin (apps/mobile/android/.../AskeNativePlugin.java). */
export interface AskeNativePlugin {
  appInfo(): Promise<{
    version: string;
    build: number;
    canInstallUpdates: boolean;
    androidVersion: string;
    abis?: string[];
  }>;
  /** Free / total internal storage of the phone. */
  storageInfo(): Promise<{ freeBytes: number; totalBytes: number }>;
  batteryStatus(): Promise<{ unrestricted: boolean; powerSave?: boolean; charging?: boolean }>;
  requestBatteryExemption(): Promise<void>;
  /** Keeps CPU and Wi-Fi awake while music plays with the screen off. */
  keepAwake(options: { playing: boolean; streaming?: boolean }): Promise<void>;
  downloadUpdate(options: {
    url: string;
    version: string;
  }): Promise<{ path: string; bytes: number }>;
  installUpdate(options: { path: string }): Promise<void>;
  openInstallSettings(): Promise<void>;
  /** After another app cut the music: watch the phone to tell when that app stops sounding. */
  watchInterruption(options: { active: boolean }): Promise<void>;
  /** Saves to Downloads (Android 10+) or opens the share sheet (older). `fileName` is the final name. */
  saveTextFile(options: {
    fileName: string;
    mimeType: string;
    text: string;
  }): Promise<{ where: 'downloads' | 'shared'; fileName: string }>;
  /** Opens Android's share menu with a text of up to 2,000 characters. */
  shareText(options: { text: string }): Promise<void>;
  /** PNG, without the data: prefix. */
  shareImage(options: { base64: string; fileName: string }): Promise<void>;
  addListener(
    event: 'updateProgress',
    listener: (p: { received: number; total: number }) => void,
  ): Promise<PluginListenerHandle>;
  /** Only when the interruption really ended; watching stops by itself afterwards. */
  addListener(event: 'interruptionEnded', listener: () => void): Promise<PluginListenerHandle>;
  /** Headphones unplugged, while music plays or a cut is being watched. */
  addListener(event: 'becomingNoisy', listener: () => void): Promise<PluginListenerHandle>;
}

export const AskeNative = registerPlugin<AskeNativePlugin>('AskeNative');
