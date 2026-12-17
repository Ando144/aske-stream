import { parseSpotifyLink } from '@aske/shared/spotify/link';
import { SPOTIFY_LIMITS } from '@aske/shared/spotify/types';
import type { MessageKey } from '../i18n';
import type { FileError, ReadError, ReadPlaylist } from './source';

export interface ErrorAction {
  text: MessageKey;
  action: 'guideMakePublic' | 'file' | 'retry' | 'updateApp' | 'guideCopyLink' | null;
  actionLabel: MessageKey | null;
}

const COPY_LINK = {
  action: 'guideCopyLink',
  actionLabel: 'spStart.action.copyLink',
} as const;
const USE_FILE = { action: 'file', actionLabel: 'spStart.action.file' } as const;
const RETRY = { action: 'retry', actionLabel: 'spStart.action.retry' } as const;

const READ_ERRORS: Record<ReadError, ErrorAction> = {
  invalid_link: { text: 'spStart.error.invalidLink', ...COPY_LINK },
  not_playlist: { text: 'spStart.error.notPlaylist', ...COPY_LINK },
  short_link_failed: { text: 'spStart.error.shortLink', ...COPY_LINK },
  private_or_missing: {
    text: 'spStart.error.privateOrMissing',
    action: 'guideMakePublic',
    actionLabel: 'spStart.action.makePublic',
  },
  empty: { text: 'spStart.error.empty', ...USE_FILE },
  changed: { text: 'spStart.error.changed', ...USE_FILE },
  network: { text: 'spStart.error.network', ...RETRY },
  rate_limited: { text: 'spStart.error.rateLimited', ...RETRY },
  hub_outdated: { text: 'spStart.error.hubOutdated', ...RETRY },
};

export function errorAction(e: ReadError): ErrorAction {
  return READ_ERRORS[e];
}

const FILE_ERRORS: Record<FileError, MessageKey> = {
  not_exportify: 'spStart.fileError.notExportify',
  too_big: 'spStart.fileError.tooBig',
  bad_zip: 'spStart.fileError.badZip',
  empty: 'spStart.fileError.empty',
  unreadable: 'spStart.fileError.unreadable',
};

export function fileErrorText(e: FileError): MessageKey {
  return FILE_ERRORS[e];
}

/**
 * One entry per pasted link. Text shared from Spotify brings a title on its own line,
 * so lines without a link only count when no line has one.
 */
export function linksIn(text: string): string[] {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && parseSpotifyLink(line) !== null);
  if (lines.length > 0) return [...new Set(lines)];
  const whole = text.trim();
  return whole ? [whole] : [];
}

export interface SplitNotice {
  name: string;
  tracks: number;
  /** How many parts the playlist was split into, including any the user removed. */
  parts: number;
  names: string[];
}

const PART_NAME = /^(.+) · \d+$/;

/** Long playlists that were split into "Name · 1", "Name · 2"… when they were read. */
export function splitNotices(items: readonly ReadPlaylist[]): SplitNotice[] {
  const groups = new Map<string, ReadPlaylist[]>();
  const known = new Map<string, SplitNotice>();
  for (const item of items) {
    if (item.split) {
      const { id, name, tracks, parts } = item.split;
      const notice = known.get(id) ?? { name, tracks, parts, names: [] };
      known.set(id, { ...notice, names: [...notice.names, item.playlist.name] });
      continue;
    }
    const base = PART_NAME.exec(item.playlist.name)?.[1];
    if (base) groups.set(base, [...(groups.get(base) ?? []), item]);
  }
  const notices: SplitNotice[] = [...known.values()];
  for (const [name, parts] of groups) {
    // Only the splitter produces parts that are completely full.
    const full = parts.some((p) => p.playlist.tracks.length === SPOTIFY_LIMITS.playlistMaxTracks);
    if (parts.length < 2 || !full) continue;
    notices.push({
      name,
      tracks: parts.reduce((sum, p) => sum + p.playlist.tracks.length, 0),
      parts: parts.length,
      names: parts.map((p) => p.playlist.name),
    });
  }
  return notices;
}
