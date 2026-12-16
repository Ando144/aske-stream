import { describe, expect, it } from 'vitest';
import { buildLibraryIndex, findLibraryMatch, type LibraryTrackLite } from '../src/spotify/library';
import type { SourceTrack } from '../src/spotify/types';

function lib(id: string, over: Partial<LibraryTrackLite> = {}): LibraryTrackLite {
  return { id, title: 'Blinding Lights', artist: 'The Weeknd', durationMs: 200_000, ...over };
}

function source(over: Partial<SourceTrack> = {}): SourceTrack {
  return { title: 'Blinding Lights', artists: ['The Weeknd'], durationMs: 200_000, ...over };
}

function match(tracks: LibraryTrackLite[], t: SourceTrack = source()): string | null {
  return findLibraryMatch(buildLibraryIndex(tracks), t);
}

describe('findLibraryMatch', () => {
  it('finds an exact match', () => {
    expect(match([lib('a'), lib('b', { title: 'Other' })])).toBe('a');
  });

  it('ignores differences in accents and case', () => {
    const track = lib('a', { title: 'CORAZÓN partío', artist: 'Alejandro Sanz' });
    expect(match([track], source({ title: 'Corazon Partio', artists: ['ALEJANDRO SÁNZ'] }))).toBe(
      'a',
    );
  });

  it('cleans YouTube noise from titles', () => {
    expect(match([lib('a', { title: 'Blinding Lights (Official Video)' })])).toBe('a');
  });

  it('matches an artist with the "- Topic" suffix', () => {
    expect(match([lib('a', { artist: 'The Weeknd - Topic' })])).toBe('a');
  });

  it('matches when the library artist is contained in the Spotify one', () => {
    expect(match([lib('a', { artist: 'Weeknd' })])).toBe('a');
  });

  it('matches any of the Spotify artists', () => {
    expect(match([lib('a')], source({ artists: ['Someone', 'The Weeknd'] }))).toBe('a');
  });

  it('matches artists only on whole words', () => {
    expect(match([lib('a', { artist: 'Queensryche' })], source({ artists: ['Queen'] }))).toBeNull();
  });

  it('rejects a different artist or an empty one', () => {
    expect(match([lib('a', { artist: 'Loi' })])).toBeNull();
    expect(match([lib('a', { artist: '' })])).toBeNull();
    expect(match([lib('a')], source({ artists: [] }))).toBeNull();
  });

  it('accepts a duration difference of 5 s and rejects more', () => {
    expect(match([lib('a', { durationMs: 205_000 })])).toBe('a');
    expect(match([lib('a', { durationMs: 205_001 })])).toBeNull();
    expect(match([lib('a', { durationMs: 194_999 })])).toBeNull();
  });

  it('matches by title and artist when a duration is unknown', () => {
    expect(match([lib('a', { durationMs: 0 })])).toBe('a');
    expect(match([lib('a')], source({ durationMs: 0 }))).toBe('a');
  });

  it('ignores podcasts', () => {
    expect(match([lib('a', { kind: 'podcast' })])).toBeNull();
    expect(match([lib('a', { kind: 'podcast' }), lib('b', { kind: 'music' })])).toBe('b');
  });

  it('breaks ties by the closest duration', () => {
    const tracks = [
      lib('unknown', { durationMs: 0 }),
      lib('far', { durationMs: 204_000 }),
      lib('near', { durationMs: 199_000 }),
    ];
    expect(match(tracks)).toBe('near');
  });

  it('returns null with an empty index', () => {
    const index = buildLibraryIndex([]);
    expect(index.size).toBe(0);
    expect(findLibraryMatch(index, source())).toBeNull();
  });

  it('does not match on an empty normalized title', () => {
    expect(match([lib('a', { title: '???' })], source({ title: '!!!' }))).toBeNull();
  });
});
