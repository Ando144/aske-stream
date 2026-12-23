import { describe, expect, it } from 'vitest';
import type { Folder, Playlist } from '@aske/shared';
import type { LocalTrack } from '../src/storage/types';
import { reconcileLibrary, sameData, type LibraryData } from '../src/stores/libraryReconcile';

const track = (id: string, over: Partial<LocalTrack> = {}) =>
  ({ id, title: id, likedAt: null, locations: { device: true }, ...over }) as LocalTrack;
const library = (tracks: LocalTrack[]): LibraryData => ({
  tracks: Object.fromEntries(tracks.map((tr) => [tr.id, tr])),
  order: tracks.map((tr) => tr.id),
  playlists: [{ id: 'p', name: 'List', trackIds: tracks.map((tr) => tr.id) } as Playlist],
  folders: [{ id: 'f', name: 'Folder' } as Folder],
});

describe('sameData', () => {
  it('compares nested data, not the order of the fields', () => {
    expect(sameData({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toBe(true);
    expect(sameData({ a: [1, 2] }, { a: [2, 1] })).toBe(false);
    expect(sameData({ a: [1] }, { a: [1, 2] })).toBe(false);
    expect(sameData([], {})).toBe(false);
    expect(sameData({ a: null }, { a: {} })).toBe(false);
  });

  it('counts an undefined field as missing, but not a null one', () => {
    expect(sameData({ a: undefined }, {})).toBe(true);
    expect(sameData({}, { a: undefined })).toBe(true);
    expect(sameData({}, { a: null })).toBe(false);
    expect(sameData({ a: null }, {})).toBe(false);
  });
});

describe('reconcileLibrary', () => {
  it('returns the very same objects when nothing changed', () => {
    const now = library([track('a'), track('b')]);
    const next = reconcileLibrary(now, library([track('a'), track('b')]));
    for (const key of ['tracks', 'order', 'playlists', 'folders'] as const) {
      expect(next[key]).toBe(now[key]);
    }
  });

  it('replaces only the song that changed', () => {
    const now = library([track('a'), track('b')]);
    const next = reconcileLibrary(now, library([track('a'), track('b', { likedAt: 5 })]));
    expect(next.tracks).not.toBe(now.tracks);
    expect(next.tracks.a).toBe(now.tracks.a);
    expect(next.tracks.b?.likedAt).toBe(5);
    expect(next.order).toBe(now.order);
  });

  it('notices songs added, deleted and moved', () => {
    const now = library([track('a'), track('b')]);
    const added = reconcileLibrary(now, library([track('c'), track('a'), track('b')]));
    expect(added.order).toEqual(['c', 'a', 'b']);
    expect(added.playlists[0]?.trackIds).toEqual(['c', 'a', 'b']);
    const deleted = reconcileLibrary(now, library([track('a')]));
    expect(Object.keys(deleted.tracks)).toEqual(['a']);
    const moved = reconcileLibrary(now, library([track('b'), track('a')]));
    expect(moved.tracks).toBe(now.tracks);
    expect(moved.order).toEqual(['b', 'a']);
  });
});
