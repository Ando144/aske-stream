import { useLibrary } from '../stores/library';
import { useOffline } from '../stores/offline';

const stillLoading = () =>
  useLibrary.getState().loaded === false || useOffline.getState().ready === false;

/** null when nothing has to be awaited, so a normal load stays synchronous. */
export function waitForLibrary(timeoutMs: number): Promise<void> | null {
  if (!stillLoading()) return null;
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      unsubscribeLibrary();
      unsubscribeOffline();
      resolve();
    };
    const check = () => {
      if (!stillLoading()) done();
    };
    const timer = setTimeout(done, timeoutMs);
    const unsubscribeLibrary = useLibrary.subscribe(check);
    const unsubscribeOffline = useOffline.subscribe(check);
  });
}
