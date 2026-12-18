import { t } from '../i18n';
import { DriveAuthRequired } from '../storage/drive/auth';

export type DownloadFailure = 'youtube_changed' | 'network' | 'unavailable' | 'other';

const CHANGED_HINTS = [
  'unable to extract',
  'nsig',
  'signature',
  'sign in to confirm',
  'http error 403',
  'requested format is not available',
  'failed to extract any player response',
  'po token',
];
const NETWORK_HINTS = ['network', 'timed out', 'unable to download', 'connection', 'no connection'];
const UNAVAILABLE_HINTS = [
  'private video',
  'unavailable',
  'removed',
  'copyright',
  'not available in your country',
];

/** Sorts a yt-dlp error: a broken video, a changed YouTube or a bad connection. */
export function classifyDownloadError(raw: string): DownloadFailure {
  const m = raw.toLowerCase();
  if (UNAVAILABLE_HINTS.some((h) => m.includes(h))) return 'unavailable';
  if (m.includes('age') && m.includes('sign in')) return 'unavailable';
  if (m === 'all_clients_failed') return 'youtube_changed';
  if (CHANGED_HINTS.some((h) => m.includes(h))) return 'youtube_changed';
  if (NETWORK_HINTS.some((h) => m.includes(h))) return 'network';
  return 'other';
}

/** Turns yt-dlp's English errors into something the user can act on. */
export function friendlyError(raw: string): string {
  const m = raw.toLowerCase();
  if (m === 'all_clients_failed') return t('ytEngine.err.allClients');
  if (m === 'youtube_changed') return t('ytEngine.err.changed');
  if (m === 'server_outdated') return t('repair.err.serverOutdated');
  if (m.includes('upload_timeout')) return t('dl.err.saveTooSlow');
  if (m.includes('local_failed')) return t('dl.err.localFailed');
  if (m.includes('storage is full') || m.includes('storage_full')) return t('dl.err.cloudFull');
  if (m.includes('drive_full')) return t('dl.err.driveFull');
  if (m.includes('drive_auth')) return t('dl.err.driveAuth');
  if (m.includes('quota') || m.includes('no space') || m.includes('enospc'))
    return t('dl.err.phoneFull');
  if (m.includes('confirm you') && m.includes('bot')) return t('dl.err.bot');
  if (m.includes('private video') || m.includes('unavailable') || m.includes('removed'))
    return t('dl.err.unavailable');
  if (m.includes('age') && m.includes('sign in')) return t('dl.err.age');
  if (m.includes('copyright') || m.includes('not available in your country'))
    return t('dl.err.blocked');
  if (classifyDownloadError(raw) === 'youtube_changed') return t('ytEngine.err.changed');
  if (
    m.includes('network') ||
    m.includes('timed out') ||
    m.includes('unable to download') ||
    m.includes('connection') ||
    m.includes('no connection')
  )
    return t('dl.err.network');
  if (m.includes('too large') || m.includes('too big')) return t('dl.err.tooBig');
  return t('dl.err.generic');
}

/** Raw text that `friendlyError` understands for a failed save. */
export function saveErrorText(err: unknown): string {
  const code = (err as { code?: string }).code;
  if (
    code === 'drive_full' ||
    code === 'upload_timeout' ||
    code === 'server_outdated' ||
    err instanceof DriveAuthRequired
  ) {
    return code ?? 'drive_auth';
  }
  return String((err as Error)?.message ?? err);
}

/** Raw text that `friendlyError` understands for a failed save on this phone. */
export function localErrorText(err: unknown): string {
  const { name = '', message = '' } = (err ?? {}) as Partial<Error>;
  return /quota|no space|enospc/i.test(`${name} ${message}`) ? 'quota' : 'local_failed';
}
