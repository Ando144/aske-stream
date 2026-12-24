import { isNative } from '../native/platform';
import { onReconnect } from '../stores/connectivity';
import { useLibrary } from '../stores/library';
import { useMixes } from '../stores/mixes';
import { useOffline } from '../stores/offline';
import { usePrefs } from '../stores/prefs';
import { useSimilar } from '../stores/similar';
import { stopBlockedDownloads } from './network';

const CHECK_MS = 15 * 60_000;

/** Keeps the mixes up to date while the app is open. Returns the cleanup; Android only. */
export function startMixWatch(): () => void {
  if (!isNative) return () => {};
  const refresh = () => void useMixes.getState().refresh();
  const onVisible = () => {
    if (document.visibilityState === 'visible') refresh();
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', refresh);
  // `online` comes before the connection is confirmed: this one fires once it is.
  const offReconnect = onReconnect(refresh);
  const offLibrary = useLibrary.subscribe((s, prev) => {
    const arrived = s.loaded && !s.loading && (prev.loading || !prev.loaded);
    // Downloads and imports add songs without loading: they may be the ones that were missing.
    const grew = s.order !== prev.order && useMixes.getState().status.daily === 'small';
    if (arrived || grew) refresh();
  });
  const offSimilar = useSimilar.subscribe((s, prev) => {
    if (s.ready && !prev.ready) onNetwork();
  });
  const offOffline = useOffline.subscribe((s, prev) => {
    if (s.ready && !prev.ready) refresh();
  });
  const offPrefs = usePrefs.subscribe((s, prev) => {
    if (s.mixesOnMobileData === prev.mixesOnMobileData) return;
    stopBlockedDownloads();
    refresh();
  });
  // Android's WebView says when the phone moves between wifi and mobile data.
  const connection = (navigator as { connection?: EventTarget }).connection;
  const onNetwork = () => {
    stopBlockedDownloads();
    refresh();
  };
  connection?.addEventListener('change', onNetwork);
  const timer = setInterval(refresh, CHECK_MS);
  return () => {
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', refresh);
    offReconnect();
    offLibrary();
    offSimilar();
    offOffline();
    offPrefs();
    connection?.removeEventListener('change', onNetwork);
    clearInterval(timer);
  };
}
