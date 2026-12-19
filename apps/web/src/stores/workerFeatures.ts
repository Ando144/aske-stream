import { workerHas, type WorkerFeature } from '@aske/shared/workerFeatures';
import { useServerUpdate } from './serverUpdate';
import { useSetup } from './setup';

function hasFeature(
  home: string | undefined,
  version: string | null,
  detected: WorkerFeature[],
  feature: WorkerFeature,
): boolean {
  if (home !== 'cloudflare') return true;
  return workerHas(version, feature) && !detected.includes(feature);
}

/** True when the home is not Cloudflare or the Worker has the feature. Non-React. */
export function canUseWorkerFeature(feature: WorkerFeature): boolean {
  const { serverVersion, detected } = useServerUpdate.getState();
  return hasFeature(useSetup.getState().config?.home, serverVersion, detected, feature);
}

/** Same, as a React hook. */
export function useWorkerFeature(feature: WorkerFeature): boolean {
  const serverVersion = useServerUpdate((s) => s.serverVersion);
  const detected = useServerUpdate((s) => s.detected);
  const home = useSetup((s) => s.config?.home);
  return hasFeature(home, serverVersion, detected, feature);
}
