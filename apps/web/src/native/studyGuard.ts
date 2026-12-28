import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface InstalledApp {
  id: string;
  label: string;
  /** Data URI, '' if the app has none. */
  icon: string;
}
export interface GuardPermissions {
  usage: boolean;
  overlay: boolean;
}
export type GuardStopReason = 'ended' | 'requested' | 'permission' | 'unanswered' | 'closed';

/** Native plugin of the allowed-apps watcher (apps/mobile/android/.../StudyGuardPlugin.java). */
export interface StudyGuardPlugin {
  listApps(o?: { ids?: string[] }): Promise<{ apps: InstalledApp[] }>;
  permissions(): Promise<GuardPermissions>;
  openPermission(o: { which: 'usage' | 'overlay' | 'appInfo' }): Promise<void>;
  /** Rejects with code 'permission' or 'start_failed'. */
  start(o: { endsAt: number; allowed: string[]; title: string; text: string }): Promise<void>;
  stop(): Promise<void>;
  status(): Promise<{ active: boolean; stoppedBy: GuardStopReason | null }>;
  /** Rejects with code 'not_found'. */
  openApp(o: { id: string }): Promise<void>;
  /** The page saw that it was brought back to the front. */
  ack(): Promise<void>;
  addListener(
    e: 'guardReturned',
    fn: (d: { id: string; label: string }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    e: 'guardStopped',
    fn: (d: { reason: GuardStopReason }) => void,
  ): Promise<PluginListenerHandle>;
}

export const StudyGuard = registerPlugin<StudyGuardPlugin>('StudyGuard');
