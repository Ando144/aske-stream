import { describe, expect, it } from 'vitest';
import {
  DAILY_NEW,
  DAILY_OWN,
  newSongsFor,
  pickOwn,
  pickSeeds,
  seededRng,
  spreadNew,
  type OwnPool,
} from '../src/mixes/compose';
import type { LocalTrack } from '../src/storage/types';
import type { Affinity } from '../src/taste/types';

const DAY = 86_400_000;
const NOW = 1_000 * DAY;

function track(id: string, over: Partial<LocalTrack> = {}): LocalTrack {
  return {
    id,
    title: `Song ${id}`,
    artist: `Artist ${id}`,
    album: '',
    durationMs: 200_000,
    sizeBytes: 1,
    bitrateKbps: null,
    hasCover: false,
    kind: 'music',
    source: null,
    sourceRef: null,
    likedAt: null,
    createdAt: 0,
    locations: {},
    mime: 'audio/ogg',
    ...over,
  };
}

const library = (count: number, over: (i: number) => Partial<LocalTrack> = () => ({})) =>
  Array.from({ length: count }, (_, i) => track(`t${i}`, over(i)));

function pool(tracks: LocalTrack[], over: Partial<OwnPool> = {}, key = '2026-12-23'): OwnPool {
  return {
    tracks,
    affinity: null,
    previousIds: new Set(),
    now: NOW,
    rng: seededRng(key),
    ...over,
  };
}

describe('seededRng', () => {
  const draw = (key: string) => {
    const rng = seededRng(key);
    return Array.from({ length: 5 }, rng);
  };

  it('repeats the same numbers for the same key, between 0 and 1', () => {
    expect(draw('2026-12-23')).toEqual(draw('2026-12-23'));
    expect(draw('2026-12-23').every((n) => n >= 0 && n < 1)).toBe(true);
  });

  it('gives other numbers for another key', () => {
    expect(draw('2026-12-24')).not.toEqual(draw('2026-12-23'));
  });
});

describe('pickOwn', () => {
  it('gives the same result for the same key and data, another one the next day', () => {
    const tracks = library(60);
    const today = pickOwn(pool(tracks), DAILY_OWN);
    expect(pickOwn(pool(tracks), DAILY_OWN)).toEqual(today);
    expect(pickOwn(pool([...tracks].reverse()), DAILY_OWN)).toEqual(today);
    expect(pickOwn(pool(tracks, {}, '2026-12-24'), DAILY_OWN)).not.toEqual(today);
  });

  it('returns up to the limit and never repeats', () => {
    const ids = pickOwn(pool(library(60)), DAILY_OWN);
    expect(ids).toHaveLength(DAILY_OWN);
    expect(new Set(ids).size).toBe(DAILY_OWN);
    expect(pickOwn(pool(library(6)), DAILY_OWN)).toHaveLength(6);
    expect(pickOwn(pool([]), DAILY_OWN)).toEqual([]);
  });

  it('prefers liked songs when nothing is known', () => {
    const tracks = library(60, (i) => ({ likedAt: i < 10 ? 1 : null }));
    const liked = pickOwn(pool(tracks), 10).filter((id) => Number(id.slice(1)) < 10);
    expect(liked.length).toBeGreaterThanOrEqual(7);
  });

  it('follows the affinity and leaves out what is skipped a lot', () => {
    const affinity: Affinity = ({ title }) => {
      const i = Number(title.slice('Song t'.length));
      if (i < 5) return 1;
      return i < 10 ? -1 : 0;
    };
    const ids = pickOwn(pool(library(30), { affinity }), 20);
    expect(ids.slice(0, 5).sort()).toEqual(['t0', 't1', 't2', 't3', 't4']);
    for (let i = 5; i < 10; i++) expect(ids).not.toContain(`t${i}`);
  });

  it('boosts recently added songs', () => {
    const tracks = library(40, (i) => ({ createdAt: i < 5 ? NOW - DAY : NOW - 31 * DAY }));
    const recent = () => 0.5;
    const ids = pickOwn(pool(tracks, { rng: recent }), 5);
    expect(ids.sort()).toEqual(['t0', 't1', 't2', 't3', 't4']);
  });

  it('holds back what was in the previous mix', () => {
    const previousIds = new Set(['t0', 't1', 't2']);
    const ids = pickOwn(pool(library(6), { previousIds, rng: () => 0.5 }), 3);
    expect(ids.sort()).toEqual(['t3', 't4', 't5']);
  });

  it('takes at most 3 songs per artist', () => {
    const tracks = library(30, (i) => ({
      artist: i < 10 ? (i % 2 ? 'Band' : 'Band feat. Guest') : `Artist ${i}`,
      likedAt: i < 10 ? 1 : null,
    }));
    const ids = pickOwn(pool(tracks), 10);
    expect(ids.filter((id) => Number(id.slice(1)) < 10)).toHaveLength(3);
  });

  it('drops the artist cap when it cannot reach the limit', () => {
    const tracks = library(8, () => ({ artist: 'Band' }));
    const ids = pickOwn(pool(tracks), DAILY_OWN);
    expect(new Set(ids).size).toBe(8);
  });

  it('does not group songs without an artist', () => {
    const tracks = library(10, (i) => ({ artist: i < 6 ? '' : `Artist ${i}`, likedAt: 1 }));
    const unnamed = pickOwn(pool(tracks, { rng: () => 0.5 }), 6);
    expect(unnamed.filter((id) => Number(id.slice(1)) < 6).length).toBeGreaterThan(3);
  });

  it('leaves podcasts out', () => {
    const tracks = library(6, (i) => ({ kind: i === 0 ? 'podcast' : 'music' }));
    expect(pickOwn(pool(tracks), DAILY_OWN)).not.toContain('t0');
    expect(pickSeeds(pool(tracks), 6).map((t) => t.id)).not.toContain('t0');
  });
});

describe('pickSeeds', () => {
  it('takes one song per artist, best first', () => {
    const tracks = library(12, (i) => ({ artist: `Artist ${i % 3}`, likedAt: i === 7 ? 1 : null }));
    const seeds = pickSeeds(pool(tracks, { rng: () => 0.5 }), 8);
    expect(seeds).toHaveLength(3);
    expect(seeds[0]!.id).toBe('t7');
    expect(new Set(seeds.map((t) => t.artist)).size).toBe(3);
  });

  it('stops at the count', () => {
    expect(pickSeeds(pool(library(20)), 4)).toHaveLength(4);
  });
});

describe('newSongsFor', () => {
  it('is never more than the own songs, up to 15', () => {
    expect([DAILY_OWN, DAILY_NEW]).toEqual([15, 15]);
    expect(newSongsFor(0)).toBe(0);
    expect(newSongsFor(1)).toBe(1);
    expect(newSongsFor(6)).toBe(6);
    expect(newSongsFor(40)).toBe(DAILY_NEW);
  });
});

describe('spreadNew', () => {
  const ids = (prefix: string, count: number) =>
    Array.from({ length: count }, (_, i) => `${prefix}${i}`);
  const shape = (mixed: string[]) => mixed.map((id) => id[0]).join('');

  it('spreads the new ones evenly, starting with an own song', () => {
    expect(shape(spreadNew(ids('o', 20), ids('n', 4)))).toBe('oooonoooonoooonoooonoooo');
  });

  it('alternates when there are as many new songs as own ones', () => {
    const mixed = spreadNew(ids('o', DAILY_OWN), ids('n', DAILY_NEW));
    expect(shape(mixed)).toBe('on'.repeat(15));
  });

  it('keeps both orders and every song', () => {
    const own = ids('o', 6);
    const fresh = ids('n', 3);
    const mixed = spreadNew(own, fresh);
    expect(mixed.filter((id) => id.startsWith('o'))).toEqual(own);
    expect(mixed.filter((id) => id.startsWith('n'))).toEqual(fresh);
  });

  it('never puts two new songs together while there are enough own ones', () => {
    for (let own = 1; own <= 12; own++) {
      for (let fresh = 0; fresh <= own; fresh++) {
        const mixed = shape(spreadNew(ids('o', own), ids('n', fresh)));
        expect(mixed).toHaveLength(own + fresh);
        expect(mixed).not.toContain('nn');
        expect(mixed[0]).toBe('o');
      }
    }
  });

  it('handles more new songs than own ones and no own songs at all', () => {
    const mixed = spreadNew(ids('o', 2), ids('n', 5));
    expect(mixed).toHaveLength(7);
    expect(mixed[0]).toBe('o0');
    expect(spreadNew([], ids('n', 3))).toEqual(['n0', 'n1', 'n2']);
    expect(spreadNew(ids('o', 3), [])).toEqual(['o0', 'o1', 'o2']);
  });
});
