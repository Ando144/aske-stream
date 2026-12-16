import type { Track } from '@aske/shared';
import { parseExportifyCsv } from '@aske/shared/spotify/csv';
import { describe, expect, it } from 'vitest';
import {
  cleanArtist,
  cleanTitle,
  csvField,
  exportFileName,
  planExport,
  toExportCsv,
  type ExportRow,
} from '../src/export/playlistExport';

function track(id: string, patch: Partial<Track> = {}): Track {
  return {
    id,
    title: `Title ${id}`,
    artist: 'Artist',
    album: 'Album',
    durationMs: 1000,
    sizeBytes: 1,
    bitrateKbps: null,
    hasCover: false,
    kind: 'music',
    source: null,
    sourceRef: null,
    likedAt: null,
    createdAt: 0,
    ...patch,
  };
}

function byId(...list: Track[]): Record<string, Track> {
  return Object.fromEntries(list.map((t) => [t.id, t]));
}

describe('planExport', () => {
  it('counts, excludes and keeps playlist order with duplicates', () => {
    const tracks = byId(
      track('a', { title: 'A (Official Video)', artist: 'Queen - Topic', album: '  X ' }),
      track('b', { kind: 'podcast' }),
      track('c', { title: '   ' }),
      track('d', { durationMs: Number.NaN }),
    );
    const plan = planExport({ trackIds: ['d', 'gone', 'b', 'a', 'c', 'a'] }, tracks);
    const a = { trackId: 'a', title: 'A', artist: 'Queen', album: 'X', durationMs: 1000 };
    expect(plan).toEqual({
      total: 6,
      missing: 1,
      large: false,
      included: [
        { trackId: 'd', title: 'Title d', artist: 'Artist', album: 'Album', durationMs: 0 },
        a,
        a,
      ],
      excluded: [
        { trackId: 'b', reason: 'podcast' },
        { trackId: 'c', reason: 'noTitle' },
      ],
    });
  });

  it.each([
    [500, false],
    [501, true],
  ])('with %i included songs large is %s', (count, large) => {
    const trackIds = Array.from({ length: count }, () => 'a');
    expect(planExport({ trackIds }, byId(track('a'))).large).toBe(large);
  });
});

describe('cleanTitle / cleanArtist', () => {
  it.each([
    ['Song (Official Video)', 'Song'],
    ['  Song   [Lyrics]  (4K) ', 'Song'],
    ['Canción (Letra)', 'Canción'],
    ['Live (2004)', 'Live (2004)'],
    ['Song (Shdow mix)', 'Song (Shdow mix)'],
    ['(Official Audio)', '(Official Audio)'],
  ])('cleanTitle(%j)', (input, expected) => {
    expect(cleanTitle(input)).toBe(expected);
  });

  it.each([
    ['Queen - Topic', 'Queen'],
    ['QueenVEVO', 'Queen'],
    ['  The   Cure ', 'The Cure'],
  ])('cleanArtist(%j)', (input, expected) => {
    expect(cleanArtist(input)).toBe(expected);
  });
});

describe('csvField', () => {
  it.each([
    ['=1+1', `"'=1+1"`],
    ['+34', `"'+34"`],
    ['-x', `"'-x"`],
    ['@SUM', `"'@SUM"`],
    ['\tx', `"'\tx"`],
    ['\rx', `"' x"`],
    ['say "hi", ok', '"say ""hi"", ok"'],
    ['a\r\nb\nc\rd', '"a b c d"'],
  ])('%j', (input, expected) => {
    expect(csvField(input)).toBe(expected);
  });
});

describe('toExportCsv', () => {
  const rows: ExportRow[] = [
    { trackId: '1', title: 'One, "two"', artist: 'Queen', album: 'A', durationMs: 215000 },
    { trackId: '2', title: 'Txori', artist: 'Ken Zazpi', album: '', durationMs: 0 },
  ];

  it('writes header and rows with CRLF and empty zero durations', () => {
    expect(toExportCsv(rows)).toBe(
      '"Track Name","Artist Name(s)","Album Name","Duration (ms)"\r\n' +
        '"One, ""two""","Queen","A","215000"\r\n' +
        '"Txori","Ken Zazpi","",""\r\n',
    );
  });

  it('round-trips through the Exportify parser', () => {
    const parsed = parseExportifyCsv(toExportCsv(rows), 'x.csv');
    if (!parsed.ok) throw new Error(parsed.reason);
    const { tracks } = parsed.playlist;
    expect(tracks.map((t) => t.title)).toEqual(['One, "two"', 'Txori']);
    expect(tracks.map((t) => t.artists)).toEqual([['Queen'], ['Ken Zazpi']]);
    expect(tracks.map((t) => t.durationMs || 0)).toEqual([215000, 0]);
  });
});

describe('exportFileName', () => {
  it.each([
    ['a/b:c*', 'abc.csv'],
    ['', 'Aske Stream.csv'],
    ['  ..  ', 'Aske Stream.csv'],
    ['.mix\u0007   de  "verano"?', 'mix de verano.csv'],
    ['x'.repeat(100), `${'x'.repeat(80)}.csv`],
  ])('%j', (input, expected) => {
    expect(exportFileName(input)).toBe(expected);
  });
});
