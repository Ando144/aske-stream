import { describe, expect, it } from 'vitest';
import {
  normalizeText,
  sanitizeSourcePlaylist,
  sourceTrackKey,
  splitLongPlaylist,
} from '../src/spotify/text';
import type { SourceTrack } from '../src/spotify/types';

const ID = '0123456789abcdefghijkl';
const URL_OK = `https://open.spotify.com/playlist/${ID}`;
const track = (title: string): SourceTrack => ({ title, artists: ['Band'], durationMs: 1000 });
const tracks = (n: number) => Array.from({ length: n }, (_, i) => track(`Song ${i}`));

describe('normalizeText', () => {
  it.each([
    ['Ñandú', 'nandu'],
    ['Txoriak txori', 'txoriak txori'],
    ['Canción ÉPICA', 'cancion epica'],
    ['HELLO World', 'hello world'],
    ["¡Hola!, ¿qué-tal? (live) don't", 'hola que tal live don t'],
    ['  mucho \t\n  espacio  ', 'mucho espacio'],
    ['ＡＢＣ', 'abc'],
    ['!!!', ''],
  ])('%j -> %j', (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });
});

describe('sourceTrackKey', () => {
  it('uses the Spotify id when present', () => {
    expect(sourceTrackKey({ ...track('Any'), spotifyId: ID })).toBe(`sp:${ID}`);
  });
  it('uses normalized title and first artist without an id', () => {
    const t = { title: 'Ñandú!', artists: ['Itoiz', 'Otro'], durationMs: 0 };
    expect(sourceTrackKey(t)).toBe('tx:nandu|itoiz');
  });
  it('works without artists', () => {
    expect(sourceTrackKey({ title: 'Solo', artists: [], durationMs: 0 })).toBe('tx:solo|');
  });
});

describe('sanitizeSourcePlaylist', () => {
  it('keeps a valid playlist as it is', () => {
    const p = {
      name: 'Mi lista',
      sourceUrl: URL_OK,
      tracks: [{ ...track('One'), spotifyId: ID }, track('Two')],
    };
    expect(sanitizeSourcePlaylist(p)).toEqual(p);
  });

  it('drops junk fields and bad tracks', () => {
    const raw = {
      name: '  Lista\u0007  ',
      extra: true,
      tracks: [
        null,
        { title: '' },
        { title: 42 },
        { title: ' Ok\u0000 ', artists: ['A', 3, '  '], durationMs: -5, spotifyId: 'short', x: 1 },
        { title: 'Long', artists: 'nope', durationMs: 86_400_001 },
      ],
    };
    expect(sanitizeSourcePlaylist(raw)).toEqual({
      name: 'Lista',
      tracks: [
        { title: 'Ok', artists: ['A'], durationMs: 0 },
        { title: 'Long', artists: [], durationMs: 0 },
      ],
    });
  });

  it('trims to the limits', () => {
    const result = sanitizeSourcePlaylist({
      name: 'n'.repeat(500),
      tracks: [
        { title: 't'.repeat(500), artists: Array(15).fill('a'.repeat(500)), durationMs: 1.6 },
      ],
    });
    expect(result?.name).toHaveLength(120);
    expect(result?.tracks[0]?.title).toHaveLength(300);
    expect(result?.tracks[0]?.artists).toHaveLength(10);
    expect(result?.tracks[0]?.artists[0]).toHaveLength(120);
    expect(result?.tracks[0]?.durationMs).toBe(2);
  });

  it.each(['https://evil.example/playlist/' + ID, URL_OK + '/x', 'javascript:alert(1)', 7])(
    'drops the foreign sourceUrl %j',
    (sourceUrl) => {
      const result = sanitizeSourcePlaylist({ name: 'L', sourceUrl, tracks: tracks(1) });
      expect(result).toEqual({ name: 'L', tracks: tracks(1) });
    },
  );

  it.each([
    ['not an object', 'x'],
    ['null', null],
    ['no tracks field', { name: 'L' }],
    ['empty tracks', { name: 'L', tracks: [] }],
    ['only invalid tracks', { name: 'L', tracks: [{}, null] }],
    ['no name', { tracks: tracks(1) }],
    ['1001 tracks', { name: 'L', tracks: tracks(1001) }],
  ])('returns null for %s', (_, raw) => {
    expect(sanitizeSourcePlaylist(raw)).toBeNull();
  });

  it('accepts exactly 1000 tracks', () => {
    expect(sanitizeSourcePlaylist({ name: 'L', tracks: tracks(1000) })?.tracks).toHaveLength(1000);
  });
});

describe('splitLongPlaylist', () => {
  it('leaves 1000 tracks in one part with the same name', () => {
    const p = { name: 'Nombre', tracks: tracks(1000) };
    expect(splitLongPlaylist(p)).toEqual([p]);
  });

  it('splits 2500 tracks in three numbered parts', () => {
    const p = { name: 'Nombre', sourceUrl: URL_OK, tracks: tracks(2500) };
    const parts = splitLongPlaylist(p);
    expect(parts.map((x) => x.name)).toEqual(['Nombre · 1', 'Nombre · 2', 'Nombre · 3']);
    expect(parts.map((x) => x.tracks.length)).toEqual([1000, 1000, 500]);
    expect(parts.flatMap((x) => x.tracks)).toEqual(p.tracks);
    expect(parts.every((x) => x.sourceUrl === URL_OK)).toBe(true);
  });

  it('keeps part names within nameMax', () => {
    const parts = splitLongPlaylist({ name: 'n'.repeat(120), tracks: tracks(3) }, 2);
    expect(parts.map((x) => Array.from(x.name).length)).toEqual([120, 120]);
    expect(parts[1]?.name.endsWith(' · 2')).toBe(true);
  });
});
