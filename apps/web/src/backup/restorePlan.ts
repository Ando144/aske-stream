import { LIMITS } from '@aske/shared';
import type { Folder, Playlist, Station } from '@aske/shared';
import { normalizeText } from '@aske/shared/spotify/text';
import type { LocalTrack } from '../storage/types';
import type {
  BackupFile,
  BackupSong,
  PendingPlaylist,
  PendingSong,
  PlaylistRestore,
  RestorePlan,
} from './types';

export interface RestoreLibrary {
  tracks: readonly LocalTrack[];
  playlists: readonly Playlist[];
  folders: readonly Folder[];
  stations: readonly Station[];
}

const nameKey = (name: string) => name.trim().toLowerCase();
const textKey = (title: string, artist: string) =>
  `${normalizeText(title)}|${normalizeText(artist)}`;

/** Library track id for each song of the copy (null = not here). */
function matchSongs(songs: readonly BackupSong[], tracks: readonly LocalTrack[]) {
  const byVideo = new Map<string, string>();
  const byText = new Map<string, string>();
  for (const t of tracks) {
    if (t.source === 'youtube' && t.sourceRef && !byVideo.has(t.sourceRef)) {
      byVideo.set(t.sourceRef, t.id);
    }
    const key = textKey(t.title, t.artist);
    if (!byText.has(key)) byText.set(key, t.id);
  }
  return songs.map((s) =>
    s.videoId ? (byVideo.get(s.videoId) ?? null) : (byText.get(textKey(s.title, s.artist)) ?? null),
  );
}

function pendingSong(song: BackupSong): PendingSong {
  return {
    videoId: song.videoId!,
    title: song.title,
    artist: song.artist,
    liked: song.liked === true,
  };
}

function planPlaylists(backup: BackupFile, lib: RestoreLibrary, matched: (string | null)[]) {
  const byName = new Map<string, Playlist>();
  for (const p of lib.playlists) if (!byName.has(nameKey(p.name))) byName.set(nameKey(p.name), p);
  let overflow = 0;
  const playlists: PlaylistRestore[] = [];
  const pendingPlaylists: PendingPlaylist[] = [];
  for (const bp of backup.playlists) {
    const existing = byName.get(nameKey(bp.name));
    const have = new Set(existing?.trackIds ?? []);
    let room = LIMITS.playlistMaxTracks - have.size;
    const addTrackIds: string[] = [];
    for (const idx of bp.songs) {
      const id = matched[idx];
      if (!id || have.has(id)) continue;
      if (room <= 0) {
        overflow++;
        continue;
      }
      have.add(id);
      addTrackIds.push(id);
      room--;
    }
    playlists.push({
      name: bp.name,
      existingId: existing?.id ?? null,
      folder: bp.folder ?? null,
      hidden: bp.hidden === true,
      addTrackIds,
    });
    const withVideo = bp.songs.filter((i) => backup.songs[i]?.videoId);
    if (withVideo.some((i) => matched[i] === null)) {
      pendingPlaylists.push({
        name: bp.name,
        items: withVideo.map((i) => pendingSong(backup.songs[i]!)),
      });
    }
  }
  return { playlists, pendingPlaylists, overflow };
}

function missingSongs(songs: readonly BackupSong[], matched: (string | null)[]) {
  const pending = new Map<string, PendingSong>();
  const lost = new Map<string, { title: string; artist: string }>();
  songs.forEach((s, i) => {
    if (matched[i] !== null) return;
    if (s.videoId) {
      if (!pending.has(s.videoId)) pending.set(s.videoId, pendingSong(s));
    } else {
      const key = textKey(s.title, s.artist);
      if (!lost.has(key)) lost.set(key, { title: s.title, artist: s.artist });
    }
  });
  return { pending: [...pending.values()], lost: [...lost.values()] };
}

function newFolders(backup: BackupFile, lib: RestoreLibrary): string[] {
  const known = new Set(lib.folders.map((f) => nameKey(f.name)));
  const out: string[] = [];
  for (const p of backup.playlists) {
    if (!p.folder || known.has(nameKey(p.folder))) continue;
    known.add(nameKey(p.folder));
    out.push(p.folder);
  }
  return out;
}

function newStations(backup: BackupFile, lib: RestoreLibrary) {
  const known = new Set(lib.stations.map((s) => s.streamUrl));
  return backup.stations.filter((s) => !known.has(s.streamUrl) && known.add(s.streamUrl));
}

function likesToAdd(backup: BackupFile, lib: RestoreLibrary, matched: (string | null)[]) {
  const unliked = new Set(lib.tracks.filter((t) => t.likedAt === null).map((t) => t.id));
  const ids = new Set<string>();
  backup.songs.forEach((s, i) => {
    const id = matched[i];
    if (s.liked && id && unliked.has(id)) ids.add(id);
  });
  return [...ids];
}

export function buildRestorePlan(backup: BackupFile, lib: RestoreLibrary): RestorePlan {
  const matched = matchSongs(backup.songs, lib.tracks);
  const { playlists, pendingPlaylists, overflow } = planPlaylists(backup, lib, matched);
  const { pending, lost } = missingSongs(backup.songs, matched);
  const likeTrackIds = likesToAdd(backup, lib, matched);
  const stations = newStations(backup, lib);
  const playlistsNew = playlists.filter((p) => p.existingId === null).length;
  return {
    playlists,
    folders: newFolders(backup, lib),
    likeTrackIds,
    stations,
    pending,
    pendingPlaylists,
    lost,
    counts: {
      songsPresent: matched.filter((id) => id !== null).length,
      songsToDownload: pending.length,
      songsLost: lost.length,
      playlistsNew,
      playlistsMerged: playlists.length - playlistsNew,
      stationsNew: stations.length,
      likes: likeTrackIds.length,
      overflow,
    },
  };
}
