import type { Playlist } from '@aske/shared';
import { describe, expect, it } from 'vitest';
import { AUTO_MAX_ITEMS, buildAutoTree, parseMediaId } from '../src/auto/tree';
import type { LocalTrack } from '../src/storage/types';

const labels = { resume: 'Resume', liked: 'Liked' };

function track(id: string, over: Partial<LocalTrack> = {}): LocalTrack {
  return {
    id,
    title: `T${id}`,
    artist: 'A',
    album: '',
    kind: 'music',
    likedAt: null,
    ...over,
  } as LocalTrack;
}

function playlist(id: string, trackIds: string[], over: Partial<Playlist> = {}): Playlist {
  return { id, name: `P${id}`, trackIds, pinnedAt: 1, ...over } as Playlist;
}

const byId = (list: LocalTrack[]) => Object.fromEntries(list.map((x) => [x.id, x]));

describe('buildAutoTree', () => {
  it('has no resume or liked entries for an empty library', () => {
    expect(buildAutoTree({ tracks: {}, playlists: [] }, labels).root).toEqual([]);
  });

  it('adds liked songs newest first, without podcasts', () => {
    const tracks = byId([
      track('a', { likedAt: 1 }),
      track('b', { likedAt: 5 }),
      track('p', { likedAt: 9, kind: 'podcast' }),
    ]);
    const tree = buildAutoTree({ tracks, playlists: [] }, labels);
    expect(tree.root.map((i) => i.id)).toEqual(['resume', 'liked']);
    expect(tree.children.liked?.map((i) => i.id)).toEqual(['liked:b', 'liked:a']);
  });

  it('keeps at most 5 pinned playlists, oldest pin first, skipping hidden and empty ones', () => {
    const tracks = byId([track('a')]);
    const playlists = [
      ...[6, 5, 4, 3, 2, 1].map((n) => playlist(`p${n}`, ['a'], { pinnedAt: n })),
      playlist('hid', ['a'], { hiddenFromLibrary: true, pinnedAt: 0 }),
      playlist('empty', [], { pinnedAt: 0 }),
      playlist('loose', ['a'], { pinnedAt: null }),
    ];
    const ids = buildAutoTree({ tracks, playlists }, labels).root.map((i) => i.id);
    expect(ids).toEqual(['resume', 'pl:p1', 'pl:p2', 'pl:p3', 'pl:p4', 'pl:p5']);
  });

  it('caps a folder at 200 songs and ignores missing ids', () => {
    const many = Array.from({ length: 250 }, (_, i) => track(`t${i}`));
    const playlists = [playlist('big', ['ghost', ...many.map((x) => x.id)])];
    const tree = buildAutoTree({ tracks: byId(many), playlists }, labels);
    expect(tree.children['pl:big']).toHaveLength(AUTO_MAX_ITEMS);
    expect(tree.children['pl:big']?.[0]?.id).toBe('pl:big:t0');
  });
});

describe('parseMediaId', () => {
  it('parses the three kinds', () => {
    expect(parseMediaId('resume')).toEqual({ kind: 'resume' });
    expect(parseMediaId('liked:x')).toEqual({ kind: 'liked', trackId: 'x' });
    expect(parseMediaId('pl:p1:t1')).toEqual({ kind: 'playlist', playlistId: 'p1', trackId: 't1' });
  });

  it('keeps colons that belong to the track id', () => {
    expect(parseMediaId('pl:p1:yt:abc')).toEqual({
      kind: 'playlist',
      playlistId: 'p1',
      trackId: 'yt:abc',
    });
  });

  it('rejects garbage', () => {
    for (const bad of ['', 'liked', 'liked:', 'pl:', 'pl:p1', 'pl:p1:', 'pl::t', 'x:y', 'liked']) {
      expect(parseMediaId(bad)).toBeNull();
    }
  });
});
