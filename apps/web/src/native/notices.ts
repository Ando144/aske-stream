import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isNative } from './platform';

export type NoticeTarget = 'update' | 'recap-month' | 'recap-year';

export interface NoticesConfig {
  updates: boolean;
  recaps: boolean; // switch on AND recapVisible(consent)
  playMonths: string[]; // last 13 months with music
  texts: {
    updatesChannel: string;
    recapsChannel: string;
    updateTitle: string; // with {version}
    updateText: string;
    monthTitle: string;
    monthText: string;
    yearTitle: string;
    yearText: string;
  };
}

/** Native plugin (apps/mobile/android/.../NoticesPlugin.java). */
export interface AskeNoticesPlugin {
  configure(options: { config: NoticesConfig }): Promise<void>;
  status(): Promise<{ granted: boolean }>;
  request(): Promise<{ granted: boolean }>;
  /** Already shown inside the app: never notify it. Keys: 'v:0.28.0', 'm:2026-12', 'y:2026'. */
  markSeen(options: { key: string }): Promise<void>;
  takePending(): Promise<{ target: NoticeTarget | null }>;
  addListener(
    event: 'open',
    listener: (p: { target: NoticeTarget }) => void,
  ): Promise<PluginListenerHandle>;
}

export const AskeNotices = registerPlugin<AskeNoticesPlugin>('AskeNotices');

export async function configureNotices(config: NoticesConfig): Promise<void> {
  if (!isNative) return;
  try {
    await AskeNotices.configure({ config });
  } catch (err) {
    console.error('Could not configure the notifications', err);
  }
}

/** Whether Android lets the app notify; false on the web. */
export async function noticesGranted(): Promise<boolean> {
  if (!isNative) return false;
  try {
    return (await AskeNotices.status()).granted;
  } catch (err) {
    console.error('Could not read the notification permission', err);
    return false;
  }
}

/** Asks Android for the notification permission; resolves to whether it was granted. */
export async function requestNotices(): Promise<boolean> {
  if (!isNative) return false;
  try {
    return (await AskeNotices.request()).granted;
  } catch (err) {
    console.error('Could not ask for the notification permission', err);
    return false;
  }
}

export async function markNoticeSeen(key: string): Promise<void> {
  if (!isNative) return;
  try {
    await AskeNotices.markSeen({ key });
  } catch (err) {
    console.error('Could not mark the notification as seen', err);
  }
}

/** The notification the app was opened with; it is cleared once read. */
export async function takeNoticeTarget(): Promise<NoticeTarget | null> {
  if (!isNative) return null;
  try {
    const { target } = await AskeNotices.takePending();
    return target ?? null;
  } catch (err) {
    console.error('Could not read the tapped notification', err);
    return null;
  }
}

/** Calls `cb` for every notification tapped while the app is open; resolves to the unsubscribe. */
export async function onNoticeOpen(cb: (target: NoticeTarget) => void): Promise<() => void> {
  if (!isNative) return () => {};
  try {
    const handle = await AskeNotices.addListener('open', ({ target }) => cb(target));
    return () => void handle.remove();
  } catch (err) {
    console.error('Could not listen for tapped notifications', err);
    return () => {};
  }
}
