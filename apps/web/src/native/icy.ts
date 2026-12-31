import { registerPlugin } from '@capacitor/core';
import { isNative } from './platform';

/** Native plugin (apps/mobile/android/.../IcyPlugin.java). */
export interface AskeIcyPlugin {
  /** One short connection. `title: null` when the station does not say what is playing. */
  read(options: { url: string }): Promise<{ supported: boolean; title: string | null }>;
}

export const AskeIcy = registerPlugin<AskeIcyPlugin>('AskeIcy');

/** Null when there is no answer: on the web, or when the read failed. */
export async function readIcy(
  url: string,
): Promise<{ supported: boolean; title: string | null } | null> {
  if (!isNative) return null;
  try {
    return await AskeIcy.read({ url });
  } catch (err) {
    console.error('Could not read what the station is playing', err);
    return null;
  }
}
