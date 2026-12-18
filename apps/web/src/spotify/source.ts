import { EXPORTIFY_LIMITS, parseExportifyCsv, type CsvParse } from '@aske/shared/spotify/csv';
import {
  findSpotifyPlaylistId,
  parseSpotifyEmbed,
  parseSpotifyLink,
  spotifyPlaylistUrl,
  type SpotifyLinkRef,
} from '@aske/shared/spotify/link';
import { splitLongPlaylist } from '@aske/shared/spotify/text';
import type { SourcePlaylist } from '@aske/shared/spotify/types';
import { decodeUtf8, readZip, ZipError } from '@aske/shared/spotify/zip';
import { fetchSpotifyPlaylistViaHub, HubError, resolveShortLinkViaHub } from '../hub/client';
import { isNative } from '../native/platform';
import { fetchSpotifyEmbedHtml, resolveSpotifyShortLink } from '../native/spotify';

export type ReadError =
  | 'invalid_link'
  | 'not_playlist'
  | 'private_or_missing'
  | 'empty'
  | 'network'
  | 'changed'
  | 'rate_limited'
  | 'hub_outdated'
  | 'short_link_failed';

export interface ReadPlaylist {
  playlist: SourcePlaylist;
  maybeTruncated: boolean;
  /** Present on the parts of a long playlist: the original size survives removing parts. */
  split?: { id: string; name: string; tracks: number; parts: number };
}

type LinkResult =
  { ok: true; playlists: ReadPlaylist[] } | { ok: false; error: ReadError; what?: string };

// Same cap as the Hub's EMBED_MAX_BYTES.
const EMBED_MAX_CHARS = 2 * 1024 * 1024;

class ReadFailure extends Error {
  constructor(readonly reason: ReadError) {
    super(reason);
    this.name = 'ReadFailure';
  }
}

function hubReadError(err: HubError): ReadError {
  switch (err.code) {
    case 'spotify_not_found':
      return 'private_or_missing';
    case 'spotify_unavailable':
      return 'changed';
    case 'rate_limited':
      return 'rate_limited';
    case 'not_found':
      return err.message === 'Unknown endpoint' ? 'hub_outdated' : 'network';
    default:
      return err.status === 400 ? 'hub_outdated' : 'network';
  }
}

function toReadError(err: unknown): ReadError {
  if (err instanceof ReadFailure) return err.reason;
  console.warn(err);
  return err instanceof HubError ? hubReadError(err) : 'network';
}

async function resolveId(ref: Exclude<SpotifyLinkRef, { kind: 'unsupported' }>): Promise<string> {
  if (ref.kind === 'playlist') return ref.id;
  if (!isNative) return (await resolveShortLinkViaHub(ref.code)).id;
  const id = findSpotifyPlaylistId(await resolveSpotifyShortLink(ref.code));
  if (!id) throw new ReadFailure('short_link_failed');
  return id;
}

async function readOnPhone(id: string): Promise<ReadPlaylist> {
  const { status, html } = await fetchSpotifyEmbedHtml(id);
  if (status === 404) throw new ReadFailure('private_or_missing');
  if (status === 429) throw new ReadFailure('rate_limited');
  if (status < 200 || status >= 300) throw new ReadFailure('network');
  if (html.length > EMBED_MAX_CHARS) throw new ReadFailure('changed');
  const parsed = parseSpotifyEmbed(html, id);
  if (!parsed.ok) {
    throw new ReadFailure(parsed.reason === 'not_found' ? 'private_or_missing' : 'changed');
  }
  return { playlist: parsed.playlist, maybeTruncated: parsed.maybeTruncated };
}

function split(playlist: SourcePlaylist, maybeTruncated: boolean): ReadPlaylist[] {
  const parts = splitLongPlaylist(playlist);
  if (parts.length < 2) return [{ playlist, maybeTruncated }];
  const split = {
    id: crypto.randomUUID(),
    name: playlist.name,
    tracks: playlist.tracks.length,
    parts: parts.length,
  };
  return parts.map((part) => ({ playlist: part, maybeTruncated, split }));
}

export async function readSpotifyLink(text: string): Promise<LinkResult> {
  const ref = parseSpotifyLink(text);
  if (!ref) return { ok: false, error: 'invalid_link' };
  if (ref.kind === 'unsupported') return { ok: false, error: 'not_playlist', what: ref.what };
  try {
    const id = await resolveId(ref);
    const read = isNative ? await readOnPhone(id) : await fetchSpotifyPlaylistViaHub(id);
    if (read.playlist.tracks.length === 0) return { ok: false, error: 'empty' };
    const playlist = { ...read.playlist, sourceUrl: spotifyPlaylistUrl(id) };
    return { ok: true, playlists: split(playlist, read.maybeTruncated) };
  } catch (err) {
    return { ok: false, error: toReadError(err) };
  }
}

export type FileError = 'not_exportify' | 'too_big' | 'bad_zip' | 'empty' | 'unreadable';

interface FilesResult {
  playlists: ReadPlaylist[];
  errors: { fileName: string; error: FileError }[];
}

const CSV_ERRORS: Record<Extract<CsvParse, { ok: false }>['reason'], FileError> = {
  not_exportify: 'not_exportify',
  empty: 'empty',
  too_many_rows: 'too_big',
};

function addCsv(bytes: Uint8Array, fileName: string, out: FilesResult): void {
  const parsed = parseExportifyCsv(decodeUtf8(bytes), fileName);
  if (parsed.ok) out.playlists.push(...split(parsed.playlist, false));
  else out.errors.push({ fileName, error: CSV_ERRORS[parsed.reason] });
}

function looksLikeZip(name: string, bytes: Uint8Array): boolean {
  const magic = [0x50, 0x4b, 0x03, 0x04];
  return /\.zip$/i.test(name) || magic.every((byte, i) => bytes[i] === byte);
}

function zipFileError(err: unknown): FileError {
  console.warn(err);
  if (!(err instanceof ZipError)) return 'unreadable';
  return err.reason === 'too_big' || err.reason === 'too_many' ? 'too_big' : 'bad_zip';
}

async function addZip(bytes: Uint8Array, fileName: string, out: FilesResult): Promise<void> {
  try {
    const entries = await readZip(bytes);
    if (entries.length === 0) out.errors.push({ fileName, error: 'empty' });
    for (const entry of entries) addCsv(entry.data, entry.name, out);
  } catch (err) {
    out.errors.push({ fileName, error: zipFileError(err) });
  }
}

async function addFile(file: File, out: FilesResult): Promise<void> {
  const fileName = file.name;
  if (file.size > EXPORTIFY_LIMITS.fileMaxBytes) {
    out.errors.push({ fileName, error: 'too_big' });
    return;
  }
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch (err) {
    console.warn(err);
    out.errors.push({ fileName, error: 'unreadable' });
    return;
  }
  if (looksLikeZip(fileName, bytes)) await addZip(bytes, fileName, out);
  else if (/\.csv$/i.test(fileName)) addCsv(bytes, fileName, out);
  else out.errors.push({ fileName, error: 'not_exportify' });
}

export async function readSpotifyFiles(files: readonly File[]): Promise<FilesResult> {
  const out: FilesResult = { playlists: [], errors: [] };
  // One at a time: each file can take tens of megabytes of memory on a phone.
  for (const file of files) await addFile(file, out);
  return out;
}
