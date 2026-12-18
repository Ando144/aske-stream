import { mediaCredentials, mediaUrl } from '../api/client';
import { driveApi, DriveError } from '../storage/drive/api';
import { getDeviceFile } from '../storage/deviceFiles';
import type { HomeKind, LocalTrack } from '../storage/types';
import type { HealthResult } from './health';

async function checkDevice(track: LocalTrack): Promise<HealthResult> {
  const file = await getDeviceFile('audio', track.id);
  return !file || file.size === 0 ? 'broken' : 'ok';
}

async function checkCloudflare(track: LocalTrack): Promise<HealthResult> {
  const remoteId = track.locations.cloudflare;
  if (!remoteId) return 'unknown';
  const res = await fetch(mediaUrl('audio', remoteId), {
    headers: { Range: 'bytes=0-0' },
    credentials: mediaCredentials(),
  });
  void res.body?.cancel().catch(() => undefined);
  if (res.status === 404) return 'broken';
  return res.ok ? 'ok' : 'unknown';
}

async function checkDrive(track: LocalTrack): Promise<HealthResult> {
  const fileId = track.locations.drive;
  if (!fileId) return 'unknown';
  try {
    const file = await driveApi.get(fileId);
    return file.trashed || file.size === '0' ? 'broken' : 'ok';
  } catch (cause) {
    return cause instanceof DriveError && cause.status === 404 ? 'broken' : 'unknown';
  }
}

/** Looks at one song without playing it. Anything doubtful (no network, errors) is `unknown`. */
export async function checkTrack(track: LocalTrack, home: HomeKind): Promise<HealthResult> {
  try {
    if (home === 'device') return await checkDevice(track);
    return home === 'cloudflare' ? await checkCloudflare(track) : await checkDrive(track);
  } catch {
    return 'unknown';
  }
}
