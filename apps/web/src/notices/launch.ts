import { onNoticeOpen, takeNoticeTarget, type NoticeTarget } from '../native/notices';
import { useUpdater } from '../stores/updater';
import { pendingVersion } from './homeCard';

/** Where a tapped notification takes the person. */
export function noticePath(target: NoticeTarget, now: number): string {
  if (target === 'update') return '/settings';
  const today = new Date(now);
  if (target === 'recap-year') return `/recap/${today.getFullYear() - 1}`;
  const last = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const month = String(last.getMonth() + 1).padStart(2, '0');
  return `/recap?month=${last.getFullYear()}-${month}`;
}

/** The notification may be newer than what the app remembers. */
async function lookForUpdate(): Promise<void> {
  await useUpdater.getState().init();
  if (!pendingVersion(useUpdater.getState())) await useUpdater.getState().check(false);
}

/** Handles the notification that opened the app and the ones tapped later. */
export function startNoticeLaunch(navigate: (path: string) => void): () => void {
  let stopped = false;
  const handle = (target: NoticeTarget) => {
    if (stopped) return;
    navigate(noticePath(target, Date.now()));
    if (target === 'update') void lookForUpdate();
  };
  let unlisten: (() => void) | undefined;
  void takeNoticeTarget().then((target) => target && handle(target));
  void onNoticeOpen(handle).then((off) => {
    if (stopped) off();
    else unlisten = off;
  });
  return () => {
    stopped = true;
    unlisten?.();
  };
}
