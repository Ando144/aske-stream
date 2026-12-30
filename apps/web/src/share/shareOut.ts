import { AskeNative } from '../native/askeNative';
import { isNative } from '../native/platform';

export type ShareOutcome = 'shared' | 'copied' | 'dismissed';

/** True when there is a share menu to open: Android, or a browser that has one. */
export function canShareOut(): boolean {
  return isNative || typeof navigator.share === 'function';
}

async function openShareMenu(content: { text: string; url: string }): Promise<void> {
  // Android's WebView has no navigator.share, so the app asks the system itself.
  if (isNative) await AskeNative.shareText({ text: `${content.text} ${content.url}` });
  else await navigator.share(content);
}

/** Shares a link, or copies it when there is no share menu. Throws if neither works. */
export async function shareOut(content: { text: string; url: string }): Promise<ShareOutcome> {
  if (canShareOut()) {
    try {
      await openShareMenu(content);
      return 'shared';
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') return 'dismissed';
      console.error('Could not open the share menu, copying the link instead', err);
    }
  }
  await navigator.clipboard.writeText(content.url);
  return 'copied';
}
