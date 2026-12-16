import { LIMITS } from '@aske/shared';
import type { SourceTrack, TrackOutcome } from '@aske/shared/spotify/types';
import { resolvePlaylist } from '../downloads/imports';
import type { NewDownload } from '../downloads/jobsStore';
import { t } from '../i18n';
import { isOnlyOnDevice } from '../storage/localExtras';
import type { LocalTrack } from '../storage/types';
import { useDownloads } from '../stores/downloads';
import { useLibrary } from '../stores/library';
import { useSetup } from '../stores/setup';
import type { ImportJob, ImportSummary } from '../stores/spotifyImport';
import { toast } from '../stores/ui';
import { summarize } from './jobs';
import { forgetOrigin, handledKeysOf, loadOrigins, saveOrigin } from './origins';

/** Waits until the library is usable: without it every playlist would look deleted. */
export async function ensureLibrary(): Promise<void> {
  const lib = useLibrary.getState();
  if (lib.loaded && !lib.loading) return;
  if (lib.loading) {
    await new Promise<void>((resolve) => {
      const stop = useLibrary.subscribe((s) => {
        if (s.loading) return;
        stop();
        resolve();
      });
    });
  } else await lib.load();
  if (!useLibrary.getState().loaded) throw new Error('The library could not be loaded');
}

export function playlistExists(id: string): boolean {
  return useLibrary.getState().playlists.some((p) => p.id === id);
}

/** A stale origin is harmless to the import itself: tell the user and carry on. */
export async function forgetOriginSafely(playlistId: string): Promise<void> {
  try {
    await forgetOrigin(playlistId);
  } catch (err) {
    console.error('Could not forget the origin of a deleted playlist', err);
    toast(t('dl.err.generic'), 'error');
  }
}

async function targetPlaylist(job: ImportJob): Promise<string> {
  if (job.playlistId && playlistExists(job.playlistId)) return job.playlistId;
  if (job.refreshOf) {
    if (playlistExists(job.refreshOf)) return job.refreshOf;
    await forgetOriginSafely(job.refreshOf);
  }
  const id = await resolvePlaylist(job.source.name, 'new');
  if (!id) throw new Error('Could not create the playlist for the import');
  return id;
}

type Song = { own: string } | { video: NewDownload; trackId?: string };

function songFor(outcome: TrackOutcome | null): Song | null {
  if (!outcome || outcome.kind === 'missing') return null;
  if (outcome.kind === 'library') {
    const track: LocalTrack | undefined = useLibrary.getState().tracks[outcome.trackId];
    if (!track) return null;
    if (track.source !== 'youtube' || !track.sourceRef) return { own: track.id };
    const video = { videoId: track.sourceRef, title: track.title, author: track.artist };
    return { video, trackId: track.id };
  }
  const pick =
    outcome.kind === 'sure'
      ? outcome.pick
      : outcome.candidates.find((c) => c.videoId === outcome.choice);
  if (!pick) return null;
  const { videoId, title, author, thumbnail } = pick;
  return { video: { videoId, title, author, thumbnail: thumbnail || undefined } };
}

interface SavePlan {
  tracks: SourceTrack[];
  outcomes: (TrackOutcome | null)[];
  overflow: number;
  ownIds: string[];
  videos: NewDownload[];
}

function planSave(job: ImportJob, playlistId: string): SavePlan {
  const { playlists, tracks: byId } = useLibrary.getState();
  const inPlaylist = new Set(playlists.find((p) => p.id === playlistId)?.trackIds ?? []);
  const idByVideo = new Map(
    Object.values(byId).flatMap((tr) => (tr.sourceRef ? [[tr.sourceRef, tr.id] as const] : [])),
  );
  let free = LIMITS.playlistMaxTracks - inPlaylist.size;
  const seen = new Set<string>();
  const plan: SavePlan = { tracks: [], outcomes: [], overflow: 0, ownIds: [], videos: [] };
  job.source.tracks.forEach((track, i) => {
    let outcome = job.outcomes[i] ?? null;
    const song = songFor(outcome);
    if (!song && outcome?.kind === 'library') outcome = { kind: 'missing' };
    if (song) {
      const id = 'own' in song ? song.own : (song.trackId ?? idByVideo.get(song.video.videoId));
      const key = id ?? ('video' in song ? `video:${song.video.videoId}` : '');
      const needsRoom = !seen.has(key) && !(id && inPlaylist.has(id));
      if (needsRoom && free <= 0) {
        plan.overflow++;
        return;
      }
      if (needsRoom) free--;
      seen.add(key);
      if ('own' in song) plan.ownIds.push(song.own);
      else plan.videos.push(song.video);
    }
    plan.tracks.push(track);
    plan.outcomes.push(outcome);
  });
  return plan;
}

async function addOwnFiles(playlistId: string, ids: string[]): Promise<void> {
  const home = useSetup.getState().config?.home;
  const { tracks } = useLibrary.getState();
  // Songs that only live on this phone cannot be part of a cloud playlist.
  const allowed = [...new Set(ids)].filter((id) => !isOnlyOnDevice(tracks[id]!, home));
  if (!allowed.length) return;
  await useLibrary.getState().addToPlaylist(playlistId, allowed, true);
  // The library store reports its own failures without throwing.
  const saved = useLibrary.getState().playlists.find((p) => p.id === playlistId);
  if (!allowed.every((id) => saved?.trackIds.includes(id))) {
    throw new Error('Could not add the songs from the library to the playlist');
  }
}

/** The songs are already on their way: a lost origin only disables "bring the new ones". */
async function rememberOrigin(job: ImportJob, playlistId: string, plan: SavePlan) {
  try {
    const previous = (await loadOrigins())[playlistId];
    await saveOrigin({
      playlistId,
      sourceUrl: job.source.sourceUrl ?? previous?.sourceUrl ?? null,
      sourceName: job.source.name,
      handledKeys: [...handledKeysOf(plan.tracks, plan.outcomes), ...(job.skippedKeys ?? [])],
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.error('Could not save the origin of an imported playlist', err);
    toast(t('dl.err.generic'), 'error');
  }
}

/**
 * Puts the matched songs in their playlist. Safe to repeat after the app was killed,
 * as long as `rememberPlaylist` persists the id before anything is added.
 */
export async function finishImport(
  job: ImportJob,
  rememberPlaylist: (playlistId: string) => Promise<void>,
): Promise<ImportSummary> {
  await ensureLibrary();
  const playlistId = await targetPlaylist(job);
  if (playlistId !== job.playlistId) await rememberPlaylist(playlistId);
  const plan = planSave(job, playlistId);
  await addOwnFiles(playlistId, plan.ownIds);
  if (plan.videos.length) {
    await useDownloads.getState().enqueue(plan.videos, { playlistId, quiet: true });
  }
  await rememberOrigin(job, playlistId, plan);
  const kept = { ...job, source: { ...job.source, tracks: plan.tracks }, outcomes: plan.outcomes };
  return summarize(kept, plan.overflow);
}
