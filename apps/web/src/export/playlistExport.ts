import type { Playlist, Track } from '@aske/shared';

export const EXPORT_LIMITS = { largeOver: 500 } as const;
export const EXPORT_CSV_HEADER = [
  'Track Name',
  'Artist Name(s)',
  'Album Name',
  'Duration (ms)',
] as const;
export const EXPORT_MIME = 'text/csv';

export type ExportExclusion = 'podcast' | 'noTitle';
export interface ExportRow {
  trackId: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
}
export interface ExportPlan {
  total: number; // playlist.trackIds.length
  included: ExportRow[]; // playlist order, cleaned
  excluded: { trackId: string; reason: ExportExclusion }[]; // playlist order
  missing: number; // ids not found in `tracks`
  large: boolean; // included.length > EXPORT_LIMITS.largeOver
}

const TRAILING_GROUP = /\s*(?:\(([^()]*)\)|\[([^[\]]*)\])\s*$/;
// Short markers must be whole words, or they would match inside real words.
const YOUTUBE_NOISE =
  /(?<![\p{L}\p{N}])(?:official|video|lyric|letra|audio|visualizer|(?:hd|4k|mv)(?![\p{L}\p{N}]))/iu;

function collapseSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function cleanTitle(title: string): string {
  let clean = title;
  for (;;) {
    const match = TRAILING_GROUP.exec(clean);
    if (!match || !YOUTUBE_NOISE.test(match[1] ?? match[2] ?? '')) break;
    clean = clean.slice(0, match.index);
  }
  return collapseSpaces(clean) || title.trim();
}

export function cleanArtist(artist: string): string {
  const clean = collapseSpaces(artist)
    .replace(/ - Topic$/i, '')
    .replace(/\s*VEVO$/i, '');
  return clean.trim() || artist.trim();
}

function toRow(trackId: string, track: Track, title: string): ExportRow {
  const { durationMs } = track;
  return {
    trackId,
    title,
    artist: cleanArtist(track.artist),
    album: track.album.trim(),
    durationMs: Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0,
  };
}

export function planExport(
  playlist: Pick<Playlist, 'trackIds'>,
  tracks: Readonly<Record<string, Track>>,
): ExportPlan {
  const included: ExportRow[] = [];
  const excluded: ExportPlan['excluded'] = [];
  let missing = 0;
  for (const trackId of playlist.trackIds) {
    const track = tracks[trackId];
    if (!track) {
      missing++;
    } else if (track.kind === 'podcast') {
      excluded.push({ trackId, reason: 'podcast' });
    } else {
      const title = cleanTitle(track.title);
      if (title) included.push(toRow(trackId, track, title));
      else excluded.push({ trackId, reason: 'noTitle' });
    }
  }
  return {
    total: playlist.trackIds.length,
    included,
    excluded,
    missing,
    large: included.length > EXPORT_LIMITS.largeOver,
  };
}

export function csvField(value: string): string {
  const oneLine = value.replace(/\r\n|\r|\n/g, ' ');
  // Checked on the raw value: a leading CR is gone once newlines become spaces.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${oneLine}` : oneLine;
  return `"${safe.replace(/"/g, '""')}"`;
}

function csvLine(values: readonly string[]): string {
  return `${values.map(csvField).join(',')}\r\n`;
}

export function toExportCsv(rows: readonly ExportRow[]): string {
  const lines = rows.map((row) =>
    csvLine([row.title, row.artist, row.album, row.durationMs ? String(row.durationMs) : '']),
  );
  return csvLine(EXPORT_CSV_HEADER) + lines.join('');
}

export function exportFileName(playlistName: string): string {
  const safe = collapseSpaces(playlistName.replace(/[\\/:*?"<>|\p{Cc}]/gu, ''));
  // Cut by code points so an emoji is never split in half.
  const name = Array.from(safe.replace(/^[.\s]+/, ''))
    .slice(0, 80)
    .join('')
    .trim();
  return `${name || 'Aske Stream'}.csv`;
}
