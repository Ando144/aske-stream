import { describe, expect, it } from 'vitest';
import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import { filterYoutube, pickFromLibrary, type LibraryContext } from '../src/similar/pick';
import { knownSongs } from '../src/similar/dedupe';
import type { LocalTrack } from '../src/storage/types';

const track = (
  id: string,
  artist = '',
  album = '',
  extra: Partial<LocalTrack> = {},
): LocalTrack => ({
  id,
  title: id,
  artist,
  album,
  durationMs: 1000,
  sizeBytes: 10,
  bitrateKbps: null,
  hasCover: false,
  kind: 'music',
  source: null,
  sourceRef: null,
  likedAt: null,
  createdAt: 1,
  locations: { device: true },
  mime: 'audio/ogg',
  ...extra,
});

const ctx = (tracks: LocalTrack[], over: Partial<LibraryContext> = {}): LibraryContext => ({
  tracks,
  playlists: [],
  plays: [],
  ...over,
});
const none = new Set<string>();

describe('pickFromLibrary', () => {
  const seed = track('s', 'Ámbar', 'Uno');

  it('ranks artist above a shared playlist', () => {
    const tracks = [seed, track('a', 'ambar'), track('p', 'Otro')];
    const c = ctx(tracks, { playlists: [{ trackIds: ['s', 'p'] }] });
    expect(pickFromLibrary([seed], c, none, 5)).toEqual(['a', 'p']);
  });

  it('adds co-listening points', () => {
    const tracks = [seed, track('x', 'A'), track('y', 'B')];
    const plays = [
      { trackId: 's', startedAt: 1000 },
      { trackId: 'y', startedAt: 2000 },
      { trackId: 'x', startedAt: 10 * 3600_000 },
    ];
    expect(pickFromLibrary([seed], ctx(tracks, { plays }), none, 5)).toEqual(['y']);
  });

  it('excludes seeds and excluded ids', () => {
    const tracks = [seed, track('a', 'Ámbar'), track('b', 'Ámbar')];
    expect(pickFromLibrary([seed], ctx(tracks), new Set(['a']), 5)).toEqual(['b']);
  });

  it('caps at 2 per artist and respects the limit', () => {
    const tracks = [seed, ...['a', 'b', 'c'].map((i) => track(i, 'Ámbar'))];
    expect(pickFromLibrary([seed], ctx(tracks), none, 5)).toEqual(['a', 'b']);
    expect(pickFromLibrary([seed], ctx(tracks), none, 1)).toEqual(['a']);
  });

  it('reorders by taste without adding or dropping songs', () => {
    const tracks = [seed, track('a', 'Ámbar'), track('b', 'Ámbar'), track('z', 'Nada')];
    const affinity = ({ title }: { title: string }) => (title === 'a' ? -1 : 1);
    expect(pickFromLibrary([seed], ctx(tracks, { affinity }), none, 5)).toEqual(['b', 'a']);
  });

  it('is deterministic', () => {
    const tracks = [seed, track('b', 'Ámbar'), track('a', 'Ámbar')];
    expect(pickFromLibrary([seed], ctx(tracks), none, 5)).toEqual(['a', 'b']);
  });
});

describe('filterYoutube', () => {
  const v = (id: string, over: Partial<RelatedVideo> = {}): RelatedVideo => ({
    id,
    title: `t-${id}`,
    author: `au-${id}`,
    duration: 200,
    thumbnail: '',
    ...over,
  });

  it('drops songs already in the library', () => {
    const lib = [track('l1', '', '', { sourceRef: 'a' }), track('t-b', 'au-b')];
    const known = knownSongs(lib);
    expect(filterYoutube([v('a'), v('b'), v('c')], known, 5).map((x) => x.id)).toEqual(['c']);
  });

  it('drops known ids, duplicates and bad durations', () => {
    const list = [v('a'), v('a'), v('b'), v('c', { duration: 30 }), v('d', { duration: 1000 })];
    const known = knownSongs([], ['b']);
    expect(filterYoutube(list, known, 5).map((x) => x.id)).toEqual(['a']);
    expect(filterYoutube([v('e', { duration: undefined })], knownSongs([]), 5)).toHaveLength(1);
  });

  it('drops a second upload of the same song within one batch', () => {
    const list = [
      v('a', { title: 'Song', author: 'X' }),
      v('b', { title: 'Song (Lyrics)', author: 'X' }),
    ];
    expect(filterYoutube(list, knownSongs([]), 5).map((x) => x.id)).toEqual(['a']);
  });

  it('caps 2 per author, keeps order and limit', () => {
    const list = ['a', 'b', 'c', 'd'].map((id) => v(id, { author: 'Same' }));
    expect(filterYoutube(list, knownSongs([]), 5).map((x) => x.id)).toEqual(['a', 'b']);
    const many = ['a', 'b', 'c'].map((id) => v(id));
    expect(filterYoutube(many, knownSongs([]), 2).map((x) => x.id)).toEqual(['a', 'b']);
  });
});
