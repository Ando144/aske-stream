import { describe, expect, it } from 'vitest';
import type { Playlist, TrackKind } from '@aske/shared';
import { hiddenTrackIds, mainLibraryIds } from '../src/lib/mainLibrary';
import type { LocalTrack } from '../src/storage/types';

const playlist = (id: string, trackIds: string[], hiddenFromLibrary?: boolean): Playlist => ({
  id,
  name: id,
  description: '',
  trackIds,
  createdAt: 1,
  updatedAt: 1,
  ...(hiddenFromLibrary === undefined ? {} : { hiddenFromLibrary }),
});

const track = (
  id: string,
  kind: TrackKind = 'music',
  likedAt: number | null = null,
): LocalTrack => ({
  id,
  title: id,
  artist: '',
  album: '',
  durationMs: 1000,
  sizeBytes: 10,
  bitrateKbps: null,
  hasCover: false,
  kind,
  source: null,
  sourceRef: null,
  likedAt,
  createdAt: 1,
  locations: { device: true },
  mime: 'audio/ogg',
});

const notLiked = () => false;

describe('hiddenTrackIds', () => {
  it('hides a song that is only in hidden playlists', () => {
    const lists = [playlist('a', ['x'], true), playlist('b', ['x', 'y'], true)];
    expect(hiddenTrackIds(lists, notLiked)).toEqual(new Set(['x', 'y']));
  });

  it('keeps a song visible if a normal playlist also has it, whatever the order', () => {
    const lists = [playlist('n', ['x'], false), playlist('h', ['x', 'y'], true)];
    expect(hiddenTrackIds(lists, notLiked)).toEqual(new Set(['y']));
    expect(hiddenTrackIds([...lists].reverse(), notLiked)).toEqual(new Set(['y']));
  });

  it('keeps a liked song visible', () => {
    const lists = [playlist('h', ['x', 'y'], true)];
    expect(hiddenTrackIds(lists, (id) => id === 'x')).toEqual(new Set(['y']));
  });

  it('treats playlists without the field as normal', () => {
    const lists = [playlist('h', ['x'], true), playlist('old', ['x'])];
    expect(hiddenTrackIds(lists, notLiked)).toEqual(new Set());
  });
});

describe('mainLibraryIds', () => {
  const tracks = {
    a: track('a'),
    b: track('b'),
    c: track('c', 'music', 5),
    p: track('p', 'podcast'),
    loose: track('loose'),
  };
  const order = ['loose', 'p', 'c', 'b', 'a', 'missing'];

  it('drops podcasts, hidden songs and unknown ids, keeping the order', () => {
    const lists = [playlist('h', ['a', 'b', 'c'], true), playlist('n', ['b'])];
    expect(mainLibraryIds(order, tracks, lists)).toEqual(['loose', 'c', 'b']);
  });

  it('shows everything again once the playlist is not hidden', () => {
    const lists = [playlist('h', ['a', 'b', 'c'], false)];
    expect(mainLibraryIds(order, tracks, lists)).toEqual(['loose', 'c', 'b', 'a']);
  });
});
