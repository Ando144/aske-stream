import { Capacitor } from '@capacitor/core';
import { LIMITS } from '@aske/shared';
import { AUDIO_SITES_MIN_SERVER } from '@aske/shared/audioLinks';
import { metadataFromYoutube } from '@aske/shared/youtube';
import { isServerOutdated } from '@aske/shared/version';
import { api, ApiError } from '../api/client';
import { squareJpeg } from '../lib/cover';
import { Downloader } from '../native/downloader';
import { deleteDeviceFile, saveDeviceFile } from '../storage/deviceFiles';
import { driveHome } from '../storage/drive/home';
import { deviceHome, fromRemote, newLocalId } from '../storage/homes';
import { putLocalExtra } from '../storage/localExtras';
import type { LocalTrack } from '../storage/types';
import { useLibrary } from '../stores/library';
import { useOffline } from '../stores/offline';
import { useServerUpdate } from '../stores/serverUpdate';
import { findInLibrary } from './imports';
import { uploadTimeoutMs, type HomeKind } from './pipeline';
import { replaceAudioIn } from './replace';
import type { DownloadedFile, DownloadJob, JobTimings, NativeInfo } from './types';

export type SaveOutcome =
  | { kind: 'saved'; track: LocalTrack; timings: JobTimings }
  | { kind: 'duplicate'; trackId: string | undefined };

export { uploadTimeoutMs };

function mimeFor(ext: string): string {
  if (ext === 'webm' || ext === 'weba') return 'audio/webm';
  if (ext === 'm4a' || ext === 'mp4') return 'audio/mp4';
  return 'audio/ogg';
}

export async function readNativeFile(path: string, signal?: AbortSignal): Promise<Blob> {
  const res = await fetch(Capacitor.convertFileSrc(path), { signal });
  if (!res.ok) throw new Error(`Could not read the downloaded file (${res.status})`);
  return res.blob();
}

/** Cover addresses to try, best first: the site's own picture, or YouTube's sizes. */
function coverUrls(job: DownloadJob, info: NativeInfo): string[] {
  if (job.source) return info.thumbnail ? [info.thumbnail] : [];
  return ['maxresdefault', 'hqdefault'].map(
    (n) => `https://i.ytimg.com/vi/${job.videoId}/${n}.jpg`,
  );
}

async function fetchCover(
  job: DownloadJob,
  info: NativeInfo,
): Promise<{ blob: Blob | null; paths: string[] }> {
  const paths: string[] = [];
  for (const url of coverUrls(job, info)) {
    try {
      const { path } = await Downloader.fetchImage({ url, jobId: job.id });
      paths.push(path);
      const square = await squareJpeg(await readNativeFile(path));
      if (square && square.size <= LIMITS.coverMaxBytes) return { blob: square, paths };
    } catch {
      // try the next size
    }
  }
  return { blob: null, paths };
}

const timed = async <T>(work: () => Promise<T>): Promise<{ value: T; ms: number }> => {
  const start = Date.now();
  const value = await work();
  return { value, ms: Date.now() - start };
};

interface Prepared {
  job: DownloadJob;
  audio: File;
  cover: Blob | null;
  coverPaths: string[];
  mime: string;
  durationMs: number;
  bitrateKbps: number | null;
  meta: ReturnType<typeof metadataFromYoutube>;
  timings: JobTimings;
  signal?: AbortSignal;
}

/** The channel stands in for a missing album: it is what groups podcast episodes into shows. */
function metadataFor(job: DownloadJob, { info }: DownloadedFile) {
  const meta = metadataFromYoutube({ ...info, id: job.videoId });
  return { ...meta, album: meta.album || info.channel || info.uploader || job.author || '' };
}

async function prepare(
  job: DownloadJob,
  file: DownloadedFile,
  signal?: AbortSignal,
): Promise<Prepared> {
  signal?.throwIfAborted();
  const meta = metadataFor(job, file);
  const durationMs = Math.round((file.info.duration ?? 0) * 1000);
  if (durationMs <= 0) throw new Error('Unknown duration');
  const mime = mimeFor(file.ext);
  const [read, cover] = await Promise.all([
    timed(async () => {
      const data = await readNativeFile(file.path, signal);
      return new File([data], `${job.source ? job.id : job.videoId}.${file.ext}`, { type: mime });
    }),
    timed(() => fetchCover(job, file.info)),
  ]);
  const audio = read.value;
  const bitrateKbps =
    Math.round(file.info.abr ?? 0) || Math.round((audio.size * 8) / durationMs) || null;
  return {
    job,
    audio,
    cover: cover.value.blob,
    coverPaths: cover.value.paths,
    mime,
    durationMs,
    bitrateKbps,
    meta,
    timings: { readMs: read.ms, coverMs: cover.ms },
    signal,
  };
}

/** Only the cover files: the audio stays until the store acknowledges the save. */
async function deleteCoverFiles(paths: string[]): Promise<void> {
  for (const path of paths) await Downloader.deleteFile({ path }).catch(() => undefined);
}

async function finish(
  p: Prepared,
  track: LocalTrack,
  uploadMs: number,
  keepCopy: boolean,
): Promise<SaveOutcome> {
  const library = await timed(async () => {
    useLibrary.getState().upsertTracks([track]);
    if (keepCopy && p.job.keepOffline && !p.signal?.aborted) {
      await useOffline.getState().adopt(track.id, p.audio, p.durationMs);
    }
  });
  return { kind: 'saved', track, timings: { ...p.timings, uploadMs, libraryMs: library.ms } };
}

const sourceOf = (job: DownloadJob) => job.source ?? 'youtube';

/** An old Worker rejects `soundcloud`/`bandcamp` as a source: ask to update it, never save as a file. */
function checkWorkerKnowsSource(job: DownloadJob): void {
  if (!job.source) return;
  const { serverVersion } = useServerUpdate.getState();
  // Unknown version (not checked yet): the Worker's own 400 will tell.
  if (serverVersion && isServerOutdated(serverVersion, AUDIO_SITES_MIN_SERVER)) {
    throw serverOutdated();
  }
}

// Only the old Worker's enum failure on meta.source means "too old"; other 400s are real errors.
function isSourceRejection(err: unknown): boolean {
  return (
    err instanceof ApiError &&
    err.code === 'validation_error' &&
    err.message.startsWith('meta.source:')
  );
}

function serverOutdated(): ApiError {
  useServerUpdate.getState().markOutdated('audioSites');
  return new ApiError(400, 'server_outdated', 'The Worker is too old for this source');
}

function uploadForm({ job, meta, ...p }: Prepared): FormData {
  const form = new FormData();
  form.append(
    'meta',
    JSON.stringify({
      title: meta.title.slice(0, LIMITS.titleMax) || job.title,
      artist: meta.artist.slice(0, LIMITS.titleMax),
      album: meta.album.slice(0, LIMITS.titleMax),
      durationMs: p.durationMs,
      bitrateKbps: p.bitrateKbps,
      source: sourceOf(job),
      sourceRef: job.videoId,
      kind: 'music',
      uploadId: job.uploadId ?? job.id,
    }),
  );
  form.append('audio', p.audio);
  if (p.cover) form.append('cover', new File([p.cover], 'cover.jpg', { type: 'image/jpeg' }));
  return form;
}

async function saveToCloudflare(p: Prepared): Promise<SaveOutcome> {
  if (p.mime === 'audio/mp4') throw new Error('Only Opus audio can be stored in Cloudflare');
  if (!navigator.onLine) throw new ApiError(0, 'network_error', 'No connection');
  const { job } = p;
  checkWorkerKnowsSource(job);
  const form = uploadForm(p);
  const timeout = AbortSignal.timeout(uploadTimeoutMs(p.audio.size));
  const signal = p.signal ? AbortSignal.any([p.signal, timeout]) : timeout;
  try {
    const upload = await timed(() => api.uploadTrack(form, signal));
    return finish(p, fromRemote(upload.value), upload.ms, true);
  } catch (err) {
    if (timeout.aborted && !p.signal?.aborted) {
      throw new ApiError(408, 'upload_timeout', 'The upload timed out');
    }
    if (job.source && isSourceRejection(err)) {
      throw serverOutdated();
    }
    if (err instanceof ApiError && err.status === 409) {
      await useLibrary.getState().load();
      return { kind: 'duplicate', trackId: findInLibrary(job.videoId)?.id };
    }
    throw err;
  }
}

async function saveToDrive(p: Prepared): Promise<SaveOutcome> {
  if (!navigator.onLine) throw new ApiError(0, 'network_error', 'No connection');
  const { job, meta } = p;
  const upload = await timed(() =>
    driveHome.addTrack(
      {
        title: meta.title || job.title,
        artist: meta.artist,
        album: meta.album,
        durationMs: p.durationMs,
        sizeBytes: p.audio.size,
        bitrateKbps: p.bitrateKbps,
        hasCover: !!p.cover,
        kind: 'music',
        source: sourceOf(job),
        sourceRef: job.videoId,
        mime: p.mime,
      },
      p.audio,
      p.cover,
      undefined,
      {
        signal: p.signal,
        timeoutMs: uploadTimeoutMs(p.audio.size),
        uploadId: job.uploadId ?? job.id,
      },
    ),
  );
  return finish(p, upload.value, upload.ms, true);
}

function phoneTrack(p: Prepared, id: string): LocalTrack {
  const { job, meta } = p;
  return {
    id,
    title: meta.title || job.title,
    artist: meta.artist,
    album: meta.album,
    durationMs: p.durationMs,
    sizeBytes: p.audio.size,
    bitrateKbps: p.bitrateKbps,
    hasCover: !!p.cover,
    kind: 'music',
    source: sourceOf(job),
    sourceRef: job.videoId,
    likedAt: null,
    createdAt: Date.now(),
    locations: { device: true },
    mime: p.mime,
  };
}

/** Writes audio and cover on this phone, then registers the song; leaves nothing behind. */
async function writeToPhone(
  p: Prepared,
  register: (track: LocalTrack) => Promise<LocalTrack>,
): Promise<SaveOutcome> {
  const id = newLocalId();
  try {
    const write = await timed(async () => {
      await saveDeviceFile('audio', id, p.audio);
      if (p.cover) await saveDeviceFile('covers', id, p.cover);
      p.signal?.throwIfAborted();
      return register(phoneTrack(p, id));
    });
    return await finish(p, write.value, write.ms, false);
  } catch (err) {
    await deleteDeviceFile('audio', id).catch(() => undefined);
    await deleteDeviceFile('covers', id).catch(() => undefined);
    throw err;
  }
}

const SAVERS: Record<HomeKind, (p: Prepared) => Promise<SaveOutcome>> = {
  cloudflare: saveToCloudflare,
  drive: saveToDrive,
  device: (p) => writeToPhone(p, (track) => deviceHome.addTrack(track)),
};

/** Swaps the audio of a song already in the library (the "Download again" repair). */
async function replaceSaved(p: Prepared, home: HomeKind, trackId: string): Promise<SaveOutcome> {
  if (home === 'cloudflare' && p.mime === 'audio/mp4') {
    throw new Error('Only Opus audio can be stored in Cloudflare');
  }
  if (home !== 'device' && !navigator.onLine)
    throw new ApiError(0, 'network_error', 'No connection');
  try {
    const saved = await timed(() =>
      replaceAudioIn(home, trackId, {
        audio: p.audio,
        cover: p.cover,
        mime: p.mime,
        bitrateKbps: p.bitrateKbps,
        timeoutMs: uploadTimeoutMs(p.audio.size),
        signal: p.signal,
      }),
    );
    return await finish(p, saved.value, saved.ms, home !== 'device');
  } catch (err) {
    if (err instanceof ApiError && err.code === 'server_outdated') {
      useServerUpdate.getState().markOutdated('redownload');
    }
    throw err;
  }
}

async function withPrepared(
  job: DownloadJob,
  file: DownloadedFile,
  signal: AbortSignal | undefined,
  save: (p: Prepared) => Promise<SaveOutcome>,
): Promise<SaveOutcome> {
  const prepared = await prepare(job, file, signal);
  try {
    signal?.throwIfAborted();
    return await save(prepared);
  } finally {
    await deleteCoverFiles(prepared.coverPaths);
  }
}

/** Saves a downloaded file into the library's home. Throws on failure; keeps the native file. */
export function saveDownloaded(
  job: DownloadJob,
  file: DownloadedFile,
  home: HomeKind,
  signal?: AbortSignal,
): Promise<SaveOutcome> {
  const trackId = job.replaceTrackId;
  const save = trackId ? (p: Prepared) => replaceSaved(p, home, trackId) : SAVERS[home];
  return withPrepared(job, file, signal, save);
}

/** Keeps a file only on this phone while the library stays in the cloud. */
export function saveDeviceOnly(
  job: DownloadJob,
  file: DownloadedFile,
  signal?: AbortSignal,
): Promise<SaveOutcome> {
  return withPrepared(job, file, signal, (p) =>
    writeToPhone(p, async (track) => {
      await putLocalExtra(track);
      return track;
    }),
  );
}
