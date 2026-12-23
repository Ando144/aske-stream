import { describe, expect, it } from 'vitest';
import {
  MIX_TASTE_WEIGHT,
  rankCandidates,
  SIMILAR_TASTE_WEIGHT,
  withNewArtists,
} from '../src/similar/rank';
import type { Candidate } from '../src/similar/youtube';

const cand = (id: string, relation: number, author = id): Candidate => ({
  id,
  title: id,
  author,
  thumbnail: '',
  relation,
});
const ids = (list: readonly { id: string }[]) => list.map((c) => c.id);

describe('rankCandidates', () => {
  const list = [cand('skipped', 1), cand('neutral', 0.9), cand('loved', 0.8)];
  const taste = ({ artist }: { artist: string }) =>
    artist === 'skipped' ? -1 : artist === 'loved' ? 1 : 0;

  it('keeps the order without affinity', () => {
    expect(ids(rankCandidates(list, null, SIMILAR_TASTE_WEIGHT))).toEqual(ids(list));
  });

  it('lowers skipped artists and raises loved ones without changing the set', () => {
    expect(ids(rankCandidates(list, taste, SIMILAR_TASTE_WEIGHT))).toEqual([
      'loved',
      'neutral',
      'skipped',
    ]);
    expect(rankCandidates(list, taste, MIX_TASTE_WEIGHT)).toHaveLength(3);
    expect(ids(list)).toEqual(['skipped', 'neutral', 'loved']);
  });

  it('keeps the incoming order on ties', () => {
    const tied = [cand('b', 1), cand('a', 1)];
    expect(ids(rankCandidates(tied, () => 0, MIX_TASTE_WEIGHT))).toEqual(['b', 'a']);
  });
});

describe('withNewArtists', () => {
  const videos = ['a', 'b', 'c', 'd', 'e', 'N1', 'f', 'N2', 'N3'].map((id) => ({
    id,
    author: id,
  }));
  const isNew = (author: string) => author.startsWith('N');

  it('replaces the last known artists to reach the share, keeping the order', () => {
    expect(ids(withNewArtists(videos, 5, isNew, 0.4))).toEqual(['a', 'b', 'c', 'N1', 'N2']);
    expect(ids(withNewArtists(videos, 5, isNew, 0.2))).toEqual(['a', 'b', 'c', 'd', 'N1']);
  });

  it('keeps the first ones when they already have enough new artists', () => {
    expect(ids(withNewArtists(videos, 6, isNew, 0.1))).toEqual(['a', 'b', 'c', 'd', 'e', 'N1']);
  });

  it('takes what there is when new artists are missing', () => {
    expect(ids(withNewArtists(videos, 3, () => false, 0.5))).toEqual(['a', 'b', 'c']);
    expect(ids(withNewArtists(videos.slice(0, 2), 5, isNew, 0.2))).toEqual(['a', 'b']);
  });
});
