import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { StudyGuard, type GuardPermissions } from '../../native/studyGuard';
import { toast } from '../../stores/ui';

/** A reading that fails counts as not granted: the sheet then explains what is needed. */
export async function readPermissions(): Promise<GuardPermissions> {
  try {
    return await StudyGuard.permissions();
  } catch (e) {
    console.error('could not read the watcher permissions', e);
    return { usage: false, overlay: false };
  }
}

export function allGranted({ usage, overlay }: GuardPermissions): boolean {
  return usage && overlay;
}

export type PermissionScreen = 'usage' | 'overlay' | 'appInfo';

/** The permissions, read again every time the user comes back to the app. */
export function useGuardPermissions() {
  const t = useT();
  const [permissions, setPermissions] = useState<GuardPermissions | null>(null);
  /** Android does not have the second permission below version 10: it then reads as granted. */
  const [needsOverlay, setNeedsOverlay] = useState(false);
  /** The user came back from the settings and something is still missing. */
  const [cameBackWithout, setCameBackWithout] = useState(false);
  const asked = useRef(false);

  const refresh = useCallback(async () => {
    const next = await readPermissions();
    setPermissions(next);
    if (!next.overlay) setNeedsOverlay(true);
    return next;
  }, []);

  useEffect(() => {
    void refresh();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') return;
      void refresh().then((next) => {
        if (asked.current && !allGranted(next)) setCameBackWithout(true);
        asked.current = false;
      });
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [refresh]);

  async function open(which: PermissionScreen) {
    asked.current = true;
    try {
      await StudyGuard.openPermission({ which });
      await refresh();
    } catch (e) {
      console.error('could not open the settings', e);
      toast(t('study.err.guard'));
    }
  }

  return { permissions, needsOverlay, cameBackWithout, open };
}
