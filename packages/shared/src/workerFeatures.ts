import { AUDIO_SITES_MIN_SERVER } from './audioLinks';
import { compareVersions } from './version';

export type WorkerFeature =
  | 'searchMore'
  | 'uploadCancels'
  | 'hidePlaylists'
  | 'redownload'
  | 'audioSites'
  | 'pairing'
  | 'sessions'
  | 'stationImage';

/** Display order in the notice. */
export const WORKER_FEATURES: readonly WorkerFeature[] = [
  'searchMore',
  'uploadCancels',
  'hidePlaylists',
  'redownload',
  'audioSites',
  'pairing',
  'sessions',
  'stationImage',
];

/** Minimum Worker version per feature (confirmed against migrations and git tags). */
export const WORKER_FEATURE_MIN: Readonly<Record<WorkerFeature, string>> = {
  pairing: '0.6.0',
  searchMore: '0.9.5',
  uploadCancels: '0.9.6',
  hidePlaylists: '0.10.0',
  redownload: '0.16.0',
  audioSites: AUDIO_SITES_MIN_SERVER,
  sessions: '0.21.0',
  stationImage: '0.27.0',
};

/** `null` means the version is not known yet, so nothing is considered missing. */
export function workerHas(version: string | null, feature: WorkerFeature): boolean {
  if (version === null) return true;
  return compareVersions(version, WORKER_FEATURE_MIN[feature]) >= 0;
}

export function missingWorkerFeatures(version: string | null): WorkerFeature[] {
  return WORKER_FEATURES.filter((feature) => !workerHas(version, feature));
}
