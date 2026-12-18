import { api } from '../api/client';
import { deleteDeviceFile, saveDeviceFile } from '../storage/deviceFiles';
import { driveHome } from '../storage/drive/home';
import { deviceHome, fromRemote } from '../storage/homes';
import type { LocalTrack } from '../storage/types';
import { useLibrary } from '../stores/library';
import type { HomeKind } from './pipeline';

/** What the save step has ready for a song whose audio is being swapped. */
export interface ReplaceInput {
  audio: File;
  cover: Blob | null;
  mime: string;
  bitrateKbps: number | null;
  timeoutMs: number;
  signal?: AbortSignal;
}

/** Keeps who the song is (id, like, date, title, artist) and takes the new audio facts. */
function merged(existing: LocalTrack, saved: LocalTrack, input: ReplaceInput): LocalTrack {
  return {
    ...saved,
    id: existing.id,
    title: existing.title,
    artist: existing.artist,
    likedAt: existing.likedAt,
    createdAt: existing.createdAt,
    hasCover: saved.hasCover || existing.hasCover,
    sizeBytes: input.audio.size,
    mime: input.mime,
    locations: { ...existing.locations, ...saved.locations },
  };
}

async function replaceOnDevice(existing: LocalTrack, input: ReplaceInput): Promise<LocalTrack> {
  await saveDeviceFile('audio', existing.id, input.audio);
  if (input.cover) {
    await saveDeviceFile('covers', existing.id, input.cover).catch(() =>
      deleteDeviceFile('covers', existing.id),
    );
  }
  input.signal?.throwIfAborted();
  const track = merged(existing, existing, input);
  return deviceHome.addTrack({
    ...track,
    bitrateKbps: input.bitrateKbps,
    hasCover: existing.hasCover || !!input.cover,
    locations: { ...existing.locations, device: true },
  });
}

async function replaceInCloudflare(existing: LocalTrack, input: ReplaceInput): Promise<LocalTrack> {
  const form = new FormData();
  form.append('audio', input.audio);
  if (input.cover)
    form.append('cover', new File([input.cover], 'cover.jpg', { type: 'image/jpeg' }));
  const timeout = AbortSignal.timeout(input.timeoutMs);
  const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;
  const track = await api.replaceAudio(existing.id, form, signal);
  return merged(existing, fromRemote(track), input);
}

async function replaceInDrive(existing: LocalTrack, input: ReplaceInput): Promise<LocalTrack> {
  const saved = await driveHome.replaceAudio(existing.id, input.audio, input.mime, {
    signal: input.signal,
    timeoutMs: input.timeoutMs,
  });
  return merged(existing, saved, input);
}

const REPLACERS: Record<HomeKind, (e: LocalTrack, i: ReplaceInput) => Promise<LocalTrack>> = {
  device: replaceOnDevice,
  cloudflare: replaceInCloudflare,
  drive: replaceInDrive,
};

/** Swaps the audio of a library song in the library's home; throws if the song is gone. */
export function replaceAudioIn(
  home: HomeKind,
  trackId: string,
  input: ReplaceInput,
): Promise<LocalTrack> {
  const existing = useLibrary.getState().tracks[trackId];
  if (!existing) throw new Error('The song to replace is no longer in the library');
  return REPLACERS[home](existing, input);
}
