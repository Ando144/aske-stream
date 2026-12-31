import { hubAvailable } from '../../hub/client';
import { loadValue } from '../../lib/storage';
import { isNative } from '../../native/platform';
import type { SettingsContext } from '../../settings/registry';
import { useCopy } from '../../stores/copy';
import { usePrefs } from '../../stores/prefs';
import { DRIVE_EMAIL_KEY, useSetup } from '../../stores/setup';
import { useTaste } from '../../stores/taste';

/** The facts that decide which settings the menu and the search offer. */
export function useSettingsContext(): SettingsContext {
  const home = useSetup((s) => s.config?.home);
  const hasCloudflare = useSetup((s) => s.savedCloudflare !== null);
  const learning = useTaste((s) => s.consent === 'on');
  const mixes = usePrefs((s) => s.mixesEnabled);
  const copyJob = useCopy((s) => s.job !== null && s.job.status !== 'dismissed');
  return {
    native: isNative,
    home,
    hasCloudflare,
    driveConnected: loadValue<string>(DRIVE_EMAIL_KEY, '') !== '',
    hub: hubAvailable(),
    learning,
    mixes,
    copyJob,
  };
}
