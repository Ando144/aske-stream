import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/stores/library', async () => {
  const { create } = await import('zustand');
  return { useLibrary: create(() => ({ tracks: {} })) };
});
vi.mock('../src/stores/similar', async () => {
  const { create } = await import('zustand');
  const useSimilar = create(() => ({ tracks: {} as Record<string, unknown> }));
  return { useSimilar, findSuggestion: (id: string) => useSimilar.getState().tracks[id] };
});

import { findTrack, findTrackByTitle } from '../src/lib/trackLookup';
import { useLibrary } from '../src/stores/library';
import { useSimilar } from '../src/stores/similar';
import type { LocalTrack } from '../src/storage/types';

function library(...songs: [string, string, string][]): Record<string, LocalTrack> {
  return Object.fromEntries(
    songs.map(([id, title, artist]) => [id, { id, title, artist } as LocalTrack]),
  );
}

describe('findTrackByTitle', () => {
  it('ignores accents and capitals', () => {
    const tracks = library(['a', 'Solamente Tú', 'Pablo Alborán']);
    expect(findTrackByTitle(tracks, 'solamente tu', 'PABLO ALBORAN')?.id).toBe('a');
  });

  it('prefers the exact artist among songs with the same title', () => {
    const tracks = library(['a', 'Home', 'One'], ['b', 'Home', 'Two']);
    expect(findTrackByTitle(tracks, 'Home', 'Two')?.id).toBe('b');
  });

  it('accepts another artist when the title is unique', () => {
    const tracks = library(['a', 'Home', 'One'], ['b', 'Away', 'Two']);
    expect(findTrackByTitle(tracks, 'Home', 'Somebody else')?.id).toBe('a');
  });

  it('gives nothing when the title is ambiguous or unknown', () => {
    const tracks = library(['a', 'Home', 'One'], ['b', 'Home', 'Two']);
    expect(findTrackByTitle(tracks, 'Home', 'Three')).toBeNull();
    expect(findTrackByTitle(tracks, 'Nowhere', 'One')).toBeNull();
  });

  it('sees the songs of a new library object', () => {
    const before = library(['a', 'Home', 'One']);
    expect(findTrackByTitle(before, 'Away', 'Two')).toBeNull();
    const after = { ...before, ...library(['b', 'Away', 'Two']) };
    expect(findTrackByTitle(after, 'Away', 'Two')?.id).toBe('b');
  });
});

describe('findTrack', () => {
  it('looks in the library first, then in the suggestions', () => {
    const own = { id: 'a', title: 'Own' } as LocalTrack;
    const dup = { id: 'sg-x', title: 'Library copy' } as LocalTrack;
    const suggested = { id: 'sg-x', title: 'Suggested' } as LocalTrack;
    const other = { id: 'sg-y', title: 'Other' } as LocalTrack;
    useLibrary.setState({ tracks: { a: own, 'sg-x': dup } });
    useSimilar.setState({ tracks: { 'sg-x': suggested, 'sg-y': other } as never });
    expect(findTrack('a')).toBe(own);
    expect(findTrack('sg-x')).toBe(dup);
    expect(findTrack('sg-y')).toBe(other);
    expect(findTrack('nope')).toBeUndefined();
    expect(findTrack(null)).toBeUndefined();
  });
});

describe('findTrack with a saved suggestion', () => {
  const copy = { id: 's1', source: 'youtube', sourceRef: 'x', title: 'Saved' } as LocalTrack;

  it('gives the saved copy, also when the temporary one is gone', () => {
    useLibrary.setState({ tracks: { s1: copy } });
    useSimilar.setState({ tracks: { 'sg-x': { id: 'sg-x' } } as never });
    expect(findTrack('sg-x')).toBe(copy);
    useSimilar.setState({ tracks: {} });
    expect(findTrack('sg-x')).toBe(copy);
  });
});
