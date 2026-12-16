import { sanitizeSourcePlaylist } from './text';
import { SPOTIFY_LIMITS, type SourcePlaylist } from './types';

export const EXPORTIFY_LIMITS = {
  fileMaxBytes: 20 * 1024 * 1024,
  zipMaxEntries: 500,
  zipEntryMaxBytes: 20 * 1024 * 1024,
  zipTotalMaxBytes: 100 * 1024 * 1024,
  rowsMax: 10_000,
} as const;

/** Reads a quoted field starting after its opening quote; returns the text and the next index. */
function readQuoted(text: string, start: number): [string, number] {
  let value = '';
  let from = start;
  for (;;) {
    const quote = text.indexOf('"', from);
    if (quote === -1) return [value + text.slice(from), text.length];
    value += text.slice(from, quote);
    if (text[quote + 1] !== '"') return [value, quote + 1];
    value += '"';
    from = quote + 2;
  }
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let i = text.startsWith('﻿') ? 1 : 0;
  const start = i;
  while (i < text.length) {
    const char = text[i];
    if (char === '"' && field === '') {
      [field, i] = readQuoted(text, i + 1);
      continue;
    }
    if (char === ',' || char === '\n' || char === '\r') {
      row.push(field);
      field = '';
      if (char !== ',') {
        rows.push(row);
        row = [];
        if (char === '\r' && text[i + 1] === '\n') i++;
      }
    } else {
      field += char;
    }
    i++;
  }
  const last = text[text.length - 1];
  if (i > start && last !== '\n' && last !== '\r') rows.push([...row, field]);
  return rows;
}

export type CsvParse =
  | { ok: true; playlist: SourcePlaylist } // NOT split: the caller calls splitLongPlaylist
  | { ok: false; reason: 'not_exportify' | 'empty' | 'too_many_rows' };

interface Columns {
  title: number;
  artists: number;
  duration: number;
  uri: number;
}

function findColumns(header: readonly string[]): Columns | null {
  const names = header.map((cell) => cell.trim().toLowerCase());
  const columns = {
    title: names.indexOf('track name'),
    artists: names.indexOf('artist name(s)'),
    duration: names.indexOf('duration (ms)'),
    uri: names.indexOf('track uri'),
  };
  return columns.title === -1 || columns.artists === -1 ? null : columns;
}

function rowToTrack(row: readonly string[], columns: Columns) {
  return {
    title: row[columns.title] ?? '',
    artists: (row[columns.artists] ?? '').split(','),
    durationMs: Number(row[columns.duration] ?? 0),
    spotifyId: /^spotify:track:([A-Za-z0-9]{22})$/.exec((row[columns.uri] ?? '').trim())?.[1],
  };
}

export function playlistNameFromFileName(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? '';
  const name = base
    .replace(/\.csv$/i, '')
    .replace(/[_\s]+/g, ' ')
    .trim();
  return name || 'Spotify';
}

export function parseExportifyCsv(text: string, fileName: string): CsvParse {
  const rows = parseCsv(text).filter((row) => row.some((cell) => cell.trim() !== ''));
  const [header, ...data] = rows;
  if (!header) return { ok: false, reason: 'empty' };
  const columns = findColumns(header);
  if (!columns) return { ok: false, reason: 'not_exportify' };
  if (data.length > EXPORTIFY_LIMITS.rowsMax) return { ok: false, reason: 'too_many_rows' };

  const name = playlistNameFromFileName(fileName);
  const playlist: SourcePlaylist = { name, tracks: [] };
  // The sanitizer refuses playlists over the app limit, but splitting is up to the caller.
  const step = SPOTIFY_LIMITS.playlistMaxTracks;
  for (let from = 0; from < data.length; from += step) {
    const tracks = data.slice(from, from + step).map((row) => rowToTrack(row, columns));
    const clean = sanitizeSourcePlaylist({ name, tracks });
    if (!clean) continue;
    playlist.name = clean.name;
    playlist.tracks.push(...clean.tracks);
  }
  return playlist.tracks.length > 0 ? { ok: true, playlist } : { ok: false, reason: 'empty' };
}
