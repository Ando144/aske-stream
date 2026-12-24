import { createDownloadNotifier } from '../downloads/notifier';
import { readNativeFile } from '../downloads/save';
import type { DownloadPriority, NativeResult } from '../downloads/types';
import { Downloader } from '../native/downloader';
import { deleteDeviceFile, saveDeviceFile } from '../storage/deviceFiles';
import type { EphemeralTrack } from './types';

/** What changes in the track once its download ended. */
export type SuggestionPatch =
  | { failed: true }
  | { locations: { device: true }; mime: string; sizeBytes: number; durationMs: number };

const warn = (what: string) => (err: unknown) => console.warn(what, err);

/** Only the texts of the phone's notification are needed from the notifier. */
const { templates } = createDownloadNotifier({ getJobs: () => [], getWaitingNetwork: () => false });

let engineReady: Promise<unknown> | null = null;

/** yt-dlp must be started once per run, as the downloads store does before its first job. */
function ensureEngine(): Promise<unknown> {
  engineReady ??= Downloader.init().catch((err: unknown) => {
    engineReady = null;
    throw err;
  });
  return engineReady;
}

/** Hands the song to the phone's queue. The job id is the suggestion id (`sg-…`). */
export async function downloadSuggestion(
  track: EphemeralTrack,
  priority: DownloadPriority,
): Promise<void> {
  await ensureEngine();
  const { videoId } = track.suggestion;
  await Downloader.queue({
    jobs: [{ jobId: track.id, videoId, title: track.title.slice(0, 200), priority }],
    texts: templates(),
  });
}

function mimeFor(ext: string | undefined): string {
  if (ext === 'webm' || ext === 'weba') return 'audio/webm';
  if (ext === 'm4a' || ext === 'mp4') return 'audio/mp4';
  return 'audio/ogg';
}

async function storeResult(result: NativeResult): Promise<SuggestionPatch> {
  if (!result.ok || !result.path) return { failed: true };
  const blob = await readNativeFile(result.path);
  await saveDeviceFile('audio', result.jobId, blob);
  return {
    locations: { device: true },
    mime: mimeFor(result.ext),
    sizeBytes: result.bytes ?? blob.size,
    durationMs: Math.round((result.info?.duration ?? 0) * 1000),
  };
}

/** Moves the finished download into the app's storage. Always acks the phone's copy. */
export async function applySuggestionResult(result: NativeResult): Promise<SuggestionPatch> {
  try {
    return await storeResult(result);
  } catch (err) {
    console.warn('Could not store the suggestion', err);
    await deleteSuggestionFiles(result.jobId);
    return { failed: true };
  } finally {
    void Downloader.ack({ jobId: result.jobId }).catch(warn('ack suggestion'));
  }
}

/** Deletes the stored audio of a suggestion; never throws. */
export async function deleteSuggestionFiles(id: string): Promise<void> {
  await deleteDeviceFile('audio', id).catch(warn('delete suggestion'));
}
