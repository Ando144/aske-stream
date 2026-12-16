import { describe, expect, it } from 'vitest';
import {
  EXPORTIFY_LIMITS,
  parseCsv,
  parseExportifyCsv,
  playlistNameFromFileName,
} from '../src/spotify/csv';

const HEADER = 'Track URI,Track Name,Artist Name(s),Duration (ms)';
const ID = '0123456789abcdefghijkl';

function parseOk(text: string, fileName = 'Mix.csv') {
  const result = parseExportifyCsv(text, fileName);
  if (!result.ok) throw new Error(`unexpected ${result.reason}`);
  return result.playlist;
}

describe('parseCsv', () => {
  it('keeps commas inside quotes', () => {
    expect(parseCsv('a,"b,c",d')).toEqual([['a', 'b,c', 'd']]);
  });
  it('unescapes doubled quotes', () => {
    expect(parseCsv('"say ""hi""",x')).toEqual([['say "hi"', 'x']]);
  });
  it('keeps newlines inside a field', () => {
    expect(parseCsv('"one\ntwo",x\ny,z')).toEqual([
      ['one\ntwo', 'x'],
      ['y', 'z'],
    ]);
  });
  it('handles CRLF and a trailing newline', () => {
    expect(parseCsv('a,b\r\nc,d\r\n')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
  });
  it('strips the BOM and keeps empty fields', () => {
    expect(parseCsv('\ufeffa,,""\n')).toEqual([['a', '', '']]);
  });
  it('returns no rows for empty text', () => {
    expect(parseCsv('')).toEqual([]);
  });
});

describe('parseExportifyCsv', () => {
  it('reads title, artists, duration and id', () => {
    const text = `${HEADER}\nspotify:track:${ID},"Song, the","Band,Other",200000`;
    expect(parseOk(text)).toEqual({
      name: 'Mix',
      tracks: [
        { title: 'Song, the', artists: ['Band', 'Other'], durationMs: 200000, spotifyId: ID },
      ],
    });
  });
  it('finds columns in any order and case', () => {
    const text = `ARTIST NAME(S),duration (ms),Extra,track name,track uri\nBand,1000,x,Song,spotify:track:${ID}`;
    expect(parseOk(text).tracks).toEqual([
      { title: 'Song', artists: ['Band'], durationMs: 1000, spotifyId: ID },
    ]);
  });
  it('works without the optional columns', () => {
    expect(parseOk('Track Name,Artist Name(s)\nSong,Band').tracks).toEqual([
      { title: 'Song', artists: ['Band'], durationMs: 0 },
    ]);
  });
  it('ignores local-file URIs and bad durations', () => {
    expect(parseOk(`${HEADER}\nspotify:local:abc,Song,Band,nope`).tracks).toEqual([
      { title: 'Song', artists: ['Band'], durationMs: 0 },
    ]);
  });
  it('skips rows without a title', () => {
    const text = `${HEADER}\n,,Band,1\n,Song,Band,1`;
    expect(parseOk(text).tracks.map((t) => t.title)).toEqual(['Song']);
  });
  it('names liked songs after the file', () => {
    expect(parseOk(`${HEADER}\n,Song,Band,1`, 'Liked_Songs.csv').name).toBe('Liked Songs');
  });
  it('rejects a foreign header', () => {
    expect(parseExportifyCsv('name,price\nx,1', 'a.csv')).toEqual({
      ok: false,
      reason: 'not_exportify',
    });
  });
  it.each(['', HEADER, `${HEADER}\n`, `${HEADER}\n,,Band,1`])('reports empty for %j', (text) => {
    expect(parseExportifyCsv(text, 'a.csv')).toEqual({ ok: false, reason: 'empty' });
  });
  it('rejects more than rowsMax rows', () => {
    const text = HEADER + '\n,Song,Band,1'.repeat(EXPORTIFY_LIMITS.rowsMax + 1);
    expect(parseExportifyCsv(text, 'a.csv')).toEqual({ ok: false, reason: 'too_many_rows' });
  });
  it('does not split playlists over 1000 tracks', () => {
    expect(parseOk(HEADER + '\n,Song,Band,1'.repeat(2500)).tracks).toHaveLength(2500);
  });
});

describe('playlistNameFromFileName', () => {
  it.each([
    ['Mi_lista.csv', 'Mi lista'],
    ['Liked_Songs.CSV', 'Liked Songs'],
    ['folder/Road__trip.csv', 'Road trip'],
    ['.csv', 'Spotify'],
  ])('%s -> %s', (file, name) => {
    expect(playlistNameFromFileName(file)).toBe(name);
  });
});
