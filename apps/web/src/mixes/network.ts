import { isOnWifi, mixNetworkAllowed } from '../lib/power';
import { useOffline } from '../stores/offline';
import { usePrefs } from '../stores/prefs';
import { useSimilar } from '../stores/similar';

/**
 * A mix song already handed to the phone would go on downloading on mobile data: cancel it. Only
 * possible while the app is alive.
 */
export function stopBlockedDownloads(): void {
  if (mixNetworkAllowed(isOnWifi(), usePrefs.getState().mixesOnMobileData)) return;
  useSimilar.getState().cancelMixDownloads();
  useOffline.getState().cancelMixDownloads();
}
