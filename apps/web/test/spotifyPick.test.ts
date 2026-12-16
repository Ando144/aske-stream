import type { SourceTrack } from '@aske/shared/spotify/types';
import { describe, expect, it } from 'vitest';
import { flattenTracks, pickAction, pickTracks } from '../src/spotify/pick';

const track = (title: string): SourceTrack => ({ title, artists: ['Band'], durationMs: 1000 });
const URL = 'https://open.spotify.com/playlist/0123456789abcdefghijkl';
const part = (name: string, titles: string[]) => ({
  playlist: { name, sourceUrl: URL, tracks: titles.map(track) },
  maybeTruncated: true,
});
const items = [part('One', ['a', 'b']), part('Two', ['c']), part('Three', ['d', 'e'])];

describe('pick', () => {
  it('flattens the tracks of every part, in order', () => {
    expect(flattenTracks(items).map((t) => t.title)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('keeps the selected indexes of the flat list and drops empty parts', () => {
    expect(pickTracks(items, new Set([1, 3]))).toEqual({
      items: [part('One', ['b']), part('Three', ['d'])],
      skippedKeys: ['tx:a|band', 'tx:c|band', 'tx:e|band'],
    });
  });

  it('does not repeat a skipped key', () => {
    const repeated = [part('One', ['a', 'a', 'b'])];
    expect(pickTracks(repeated, new Set([2])).skippedKeys).toEqual(['tx:a|band']);
  });

  it('skips nothing when everything is selected', () => {
    expect(pickTracks(items, new Set([0, 1, 2, 3, 4]))).toEqual({ items, skippedKeys: [] });
  });
});

describe('pickAction', () => {
  it('imports whenever songs are selected', () => {
    expect(pickAction(2, false)).toBe('import');
    expect(pickAction(1, true)).toBe('import');
  });

  it('dismisses the new songs when none is selected while merging', () => {
    expect(pickAction(0, true)).toBe('dismiss');
  });

  it('does nothing when none is selected for a new playlist', () => {
    expect(pickAction(0, false)).toBe('none');
  });
});
