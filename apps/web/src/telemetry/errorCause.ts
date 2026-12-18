import type { TelemetryErrorCause } from '@aske/shared/telemetryExtra';

const STATUS_CAUSES: Record<number, TelemetryErrorCause> = {
  401: 'auth',
  403: 'auth',
  404: 'not_found',
  507: 'storage_full',
};
// ApiError and DriveError say 'network_error'; HubError, CfError and the phone say 'network'.
const CODE_CAUSES: Record<string, TelemetryErrorCause> = {
  network: 'network',
  network_error: 'network',
  storage_full: 'storage_full',
  drive_full: 'storage_full',
  youtube_changed: 'youtube_changed',
};
/** How Chrome, Firefox and Safari word a failed fetch. */
const FETCH_FAILURE_RE = /failed to fetch|networkerror|load failed/i;
const FORMAT_MEDIA_CODES: readonly unknown[] = [3, 4]; // MEDIA_ERR_DECODE, SRC_NOT_SUPPORTED

function isMediaFormatError(err: object): boolean {
  if (typeof MediaError === 'undefined' || !(err instanceof MediaError)) return false;
  return FORMAT_MEDIA_CODES.includes(err.code);
}

export function classifyError(err: unknown, online: boolean): TelemetryErrorCause {
  if (!online) return 'offline';
  if (typeof err !== 'object' || err === null) return 'other';
  if (err instanceof TypeError) return FETCH_FAILURE_RE.test(err.message) ? 'network' : 'other';
  if (isMediaFormatError(err)) return 'format';
  const { name, code, status } = err as { name?: unknown; code?: unknown; status?: unknown };
  if (name === 'QuotaExceededError') return 'storage_full';
  if (typeof code === 'string' && Object.hasOwn(CODE_CAUSES, code)) return CODE_CAUSES[code]!;
  if (typeof status === 'number') return STATUS_CAUSES[status] ?? 'other';
  return 'other';
}
