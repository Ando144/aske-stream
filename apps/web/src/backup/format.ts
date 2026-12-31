import { isStationImage, LIMITS, sortPlaylists } from '@aske/shared';
import type { Folder, Playlist, Station } from '@aske/shared';
import { isVideoId } from '@aske/shared/hub';
import type { LocalTrack } from '../storage/types';
import {
  BACKUP_APP,
  BACKUP_KIND,
  BACKUP_MAX_CHARS,
  BACKUP_VERSION,
  type BackupFile,
  type BackupParse,
  type BackupPlaylist,
  type BackupSong,
  type BackupStation,
} from './types';

const MAX_SONGS = 50_000;
const MAX_PLAYLISTS = 2000;
const MAX_STATIONS = 500;
const MAX_TAGS = 20;

export interface BackupInput {
  tracks: readonly LocalTrack[];
  playlists: readonly Playlist[];
  folders: readonly Folder[];
  stations: readonly Station[];
  now: number;
}

function songOf(t: LocalTrack): BackupSong {
  const song: BackupSong = { title: t.title, artist: t.artist };
  if (t.album) song.album = t.album;
  if (t.source === 'youtube' && t.sourceRef) song.videoId = t.sourceRef;
  if (t.kind === 'podcast') song.kind = 'podcast';
  if (t.likedAt !== null) song.liked = true;
  if (t.durationMs > 0) song.durationMs = Math.round(t.durationMs);
  return song;
}

function stationOf(s: Station): BackupStation {
  const out: BackupStation = { name: s.name, streamUrl: s.streamUrl, liked: s.likedAt !== null };
  if (s.homepage) out.homepage = s.homepage;
  if (s.favicon) out.favicon = s.favicon;
  if (s.countryCode) out.countryCode = s.countryCode;
  if (s.tags.length > 0) out.tags = s.tags;
  if (s.rbUuid) out.rbUuid = s.rbUuid;
  return out;
}

export function buildBackup(input: BackupInput): BackupFile {
  const indexById = new Map(input.tracks.map((t, i) => [t.id, i]));
  const folderName = new Map(input.folders.map((f) => [f.id, f.name]));
  const playlists = sortPlaylists(input.playlists).map((p): BackupPlaylist => {
    const out: BackupPlaylist = {
      name: p.name,
      songs: p.trackIds.flatMap((id) => (indexById.has(id) ? [indexById.get(id)!] : [])),
    };
    const folder = p.folderId ? folderName.get(p.folderId) : undefined;
    if (folder) out.folder = folder;
    if (p.hiddenFromLibrary) out.hidden = true;
    return out;
  });
  return {
    app: BACKUP_APP,
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    createdAt: input.now,
    songs: input.tracks.map(songOf),
    playlists,
    stations: input.stations.map(stationOf),
  };
}

export function serializeBackup(file: BackupFile): string {
  return JSON.stringify(file);
}

export function backupFileName(now: Date): string {
  return `aske-stream-backup-${now.toISOString().slice(0, 10)}.json`;
}

type Raw = Record<string, unknown>;

const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

function text(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function httpUrl(v: unknown): string | undefined {
  const url = text(v, LIMITS.urlMax);
  return /^https?:\/\//i.test(url) ? url : undefined;
}

function cleanSong(v: unknown): BackupSong | null {
  if (!isRecord(v)) return null;
  const title = text(v.title, LIMITS.titleMax);
  if (!title) return null;
  const song: BackupSong = { title, artist: text(v.artist, LIMITS.titleMax) };
  const album = text(v.album, LIMITS.titleMax);
  if (album) song.album = album;
  if (typeof v.videoId === 'string' && isVideoId(v.videoId)) song.videoId = v.videoId;
  if (v.kind === 'podcast') song.kind = 'podcast';
  if (v.liked === true) song.liked = true;
  if (typeof v.durationMs === 'number' && Number.isFinite(v.durationMs) && v.durationMs > 0) {
    song.durationMs = Math.round(v.durationMs);
  }
  return song;
}

function cleanPlaylist(v: unknown, remap: ReadonlyMap<number, number>): BackupPlaylist | null {
  if (!isRecord(v) || !Array.isArray(v.songs)) return null;
  const name = text(v.name, LIMITS.nameMax);
  if (!name) return null;
  const seen = new Set<number>();
  for (const raw of v.songs) {
    const mapped = typeof raw === 'number' ? remap.get(raw) : undefined;
    if (mapped !== undefined) seen.add(mapped);
    if (seen.size >= LIMITS.playlistMaxTracks) break;
  }
  const out: BackupPlaylist = { name, songs: [...seen] };
  const folder = text(v.folder, LIMITS.nameMax);
  if (folder) out.folder = folder;
  if (v.hidden === true) out.hidden = true;
  return out;
}

function cleanStation(v: unknown): BackupStation | null {
  if (!isRecord(v)) return null;
  const name = text(v.name, LIMITS.nameMax);
  const streamUrl = httpUrl(v.streamUrl);
  if (!name || !streamUrl) return null;
  const out: BackupStation = { name, streamUrl, liked: v.liked === true };
  const homepage = httpUrl(v.homepage);
  // Not cut to length like other texts: a truncated photo would be a broken one.
  const favicon = typeof v.favicon === 'string' ? v.favicon.trim() : '';
  const country = text(v.countryCode, 8);
  if (homepage) out.homepage = homepage;
  if (favicon && isStationImage(favicon)) out.favicon = favicon;
  if (country) out.countryCode = country;
  if (Array.isArray(v.tags)) {
    const tags = v.tags.map((t) => text(t, LIMITS.nameMax)).filter(Boolean);
    if (tags.length > 0) out.tags = tags.slice(0, MAX_TAGS);
  }
  if (typeof v.rbUuid === 'string' && v.rbUuid) out.rbUuid = text(v.rbUuid, LIMITS.nameMax);
  return out;
}

function cleanSongs(raw: unknown[]): { songs: BackupSong[]; remap: Map<number, number> } {
  const songs: BackupSong[] = [];
  const remap = new Map<number, number>();
  raw.slice(0, MAX_SONGS).forEach((item, i) => {
    const song = cleanSong(item);
    if (!song) return;
    remap.set(i, songs.length);
    songs.push(song);
  });
  return { songs, remap };
}

function compact<T>(items: unknown[], max: number, clean: (v: unknown) => T | null): T[] {
  return items
    .slice(0, max)
    .map(clean)
    .filter((x): x is T => x !== null);
}

export function parseBackup(raw: string): BackupParse {
  if (raw.length > BACKUP_MAX_CHARS) return { ok: false, reason: 'too_big' };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'not_json' };
  }
  if (
    !isRecord(data) ||
    data.app !== BACKUP_APP ||
    data.kind !== BACKUP_KIND ||
    !Array.isArray(data.songs) ||
    !Array.isArray(data.playlists) ||
    !Array.isArray(data.stations)
  ) {
    return { ok: false, reason: 'not_backup' };
  }
  if (typeof data.version === 'number' && data.version > BACKUP_VERSION) {
    return { ok: false, reason: 'newer_version' };
  }
  const { songs, remap } = cleanSongs(data.songs);
  return {
    ok: true,
    file: {
      app: BACKUP_APP,
      kind: BACKUP_KIND,
      version: BACKUP_VERSION,
      createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
      songs,
      playlists: compact(data.playlists, MAX_PLAYLISTS, (p) => cleanPlaylist(p, remap)),
      stations: compact(data.stations, MAX_STATIONS, cleanStation),
    },
  };
}
