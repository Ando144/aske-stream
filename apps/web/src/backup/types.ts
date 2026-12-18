export const BACKUP_APP = 'aske-stream';
export const BACKUP_KIND = 'library-backup';
export const BACKUP_VERSION = 1;
export const BACKUP_MIME = 'application/json';
/** Larger files are refused before parsing. */
export const BACKUP_MAX_CHARS = 5_000_000;

export interface BackupSong {
  title: string;
  artist: string;
  album?: string;
  /** YouTube video id; absent for imported files (they cannot be fetched again). */
  videoId?: string;
  kind?: 'podcast';
  liked?: boolean;
  durationMs?: number;
}
export interface BackupPlaylist {
  name: string;
  folder?: string;
  hidden?: boolean;
  /** Indexes into BackupFile.songs, in playlist order. */
  songs: number[];
}
export interface BackupStation {
  name: string;
  streamUrl: string;
  homepage?: string;
  favicon?: string;
  countryCode?: string;
  tags?: string[];
  rbUuid?: string | null;
  liked: boolean;
}
export interface BackupFile {
  app: typeof BACKUP_APP;
  kind: typeof BACKUP_KIND;
  version: number;
  createdAt: number;
  songs: BackupSong[];
  playlists: BackupPlaylist[];
  stations: BackupStation[];
}
export type BackupParseError = 'not_json' | 'not_backup' | 'newer_version' | 'too_big';
export type BackupParse = { ok: true; file: BackupFile } | { ok: false; reason: BackupParseError };

/** A YouTube song that is not in the library yet. */
export interface PendingSong {
  videoId: string;
  title: string;
  artist: string;
  liked: boolean;
}
export interface PlaylistRestore {
  name: string;
  /** Playlist with the same name (trim + lower case) already here, or null = create it. */
  existingId: string | null;
  folder: string | null;
  hidden: boolean;
  /** Songs already in the library to add now (not already in it, respecting 1000). */
  addTrackIds: string[];
}
export interface PendingPlaylist {
  name: string;
  /** ALL its YouTube songs in order (present and missing), so `enqueue` keeps the order. */
  items: PendingSong[];
}
export interface RestorePlan {
  playlists: PlaylistRestore[];
  /** Folder names to create (none with that name, case-insensitive). */
  folders: string[];
  /** Present songs liked in the copy and not liked here. */
  likeTrackIds: string[];
  /** Stations whose streamUrl is not saved here yet. */
  stations: BackupStation[];
  /** Missing YouTube songs, unique by videoId. */
  pending: PendingSong[];
  /** Only playlists with at least one missing song. */
  pendingPlaylists: PendingPlaylist[];
  /** Imported files not found here: cannot be fetched again. */
  lost: { title: string; artist: string }[];
  counts: {
    songsPresent: number;
    songsToDownload: number;
    songsLost: number;
    playlistsNew: number;
    playlistsMerged: number;
    stationsNew: number;
    likes: number;
    /** Songs left out because a playlist would pass 1000. */
    overflow: number;
  };
}
