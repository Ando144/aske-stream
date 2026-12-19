import { describe, expect, it } from 'vitest';
import {
  idsToPrefetch,
  interleave,
  mergePicks,
  ownAnchor,
  pendingCount,
  pendingSuggestions,
  placeRefill,
  reapplySuggestions,
  refillSize,
  shouldRefill,
  stripSuggestions,
  suggestionCount,
} from '../src/similar/mix';

const every2 = () => 0;
const every3 = () => 0.9;
const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);

describe('suggestionCount', () => {
  it('scales between 3 and 10', () => {
    expect(suggestionCount(0)).toBe(3);
    expect(suggestionCount(10)).toBe(4);
    expect(suggestionCount(100)).toBe(10);
  });
});

describe('mergePicks / stripSuggestions / idsToPrefetch', () => {
  it('alternates, fills and dedupes', () => {
    expect(mergePicks(['a', 'b'], ['x', 'y'], 10)).toEqual(['a', 'x', 'b', 'y']);
    expect(mergePicks(['a'], ['x', 'y', 'z'], 10)).toEqual(['a', 'x', 'y', 'z']);
    expect(mergePicks(['a', 'b'], ['a'], 10)).toEqual(['a', 'b']);
    expect(mergePicks(ids('l', 8), ids('y', 8), 20)).toHaveLength(10);
    expect(mergePicks(['a', 'b', 'c'], [], 2)).toEqual(['a', 'b']);
  });

  it('strips suggestions', () => {
    expect(stripSuggestions(['a', 'sg-1', 'b'], new Set(['sg-1']))).toEqual(['a', 'b']);
  });

  it('prefetches only what needs it among the first ahead', () => {
    const need = (id: string) => id !== 'b';
    expect(idsToPrefetch(['a', 'b', 'c', 'd'], need)).toEqual(['a', 'c']);
    expect(idsToPrefetch(['a', 'b', 'c', 'd'], need, 4)).toEqual(['a', 'c', 'd']);
  });
});

describe('interleave', () => {
  it('inserts every 2 or every 3 own songs', () => {
    expect(interleave(ids('o', 4), ['s0', 's1'], every2)).toEqual([
      'o0',
      'o1',
      's0',
      'o2',
      'o3',
      's1',
    ]);
    expect(interleave(ids('o', 6), ['s0', 's1'], every3)).toEqual([
      'o0',
      'o1',
      'o2',
      's0',
      'o3',
      'o4',
      'o5',
      's1',
    ]);
  });

  it('puts leftovers at the end, caps at 10, handles empty own', () => {
    expect(interleave(['o0'], ['s0', 's1'], every2)).toEqual(['o0', 's0', 's1']);
    const out = interleave(ids('o', 4), ids('s', 15), every2);
    expect(out.filter((i) => i.startsWith('s'))).toHaveLength(10);
    expect(interleave([], ids('s', 15), every2)).toHaveLength(10);
  });
});

describe('pendingSuggestions / ownAnchor', () => {
  const ctx = ['a', 'sg-1', 'b', 'sg-2'];
  it('lists pending after index in context order', () => {
    expect(pendingSuggestions(ctx, 1, ['sg-2', 'sg-1'])).toEqual(['sg-2']);
    expect(pendingSuggestions(ctx, 0, ['sg-2', 'sg-1'])).toEqual(['sg-1', 'sg-2']);
  });

  it('finds the own anchor', () => {
    const s = new Set(['sg-1', 'sg-2']);
    expect(ownAnchor(ctx, 2, s)).toBe('b');
    expect(ownAnchor(ctx, 3, s)).toBe('b');
    expect(ownAnchor(['sg-1', 'sg-2'], 1, s)).toBeNull();
  });
});

describe('reapplySuggestions', () => {
  it('reinserts pending ones in order after a reorder, keeping the past', () => {
    const context = ['p0', 'cur', 'o3', 'o1', 'o2', 'o4', 'o5'];
    const r = reapplySuggestions(context, 1, ['sg-a', 'sg-b'], every2);
    expect(r.context).toEqual(['p0', 'cur', 'o3', 'o1', 'sg-a', 'o2', 'o4', 'sg-b', 'o5']);
    expect(r.suggested).toEqual(['sg-a', 'sg-b']);
  });

  it('every 3 and no lost or duplicated ids', () => {
    const own = ids('o', 7);
    const r = reapplySuggestions(['cur', ...own], 0, ids('sg-', 3), every3);
    expect(r.context[4]).toBe('sg-0');
    expect([...r.context].sort()).toEqual(['cur', ...own, ...ids('sg-', 3)].sort());
    expect(new Set(r.context).size).toBe(r.context.length);
  });

  it('never exceeds 10 and drops played ones from suggested', () => {
    const r = reapplySuggestions(['cur', ...ids('o', 5)], 0, ids('sg-', 12), every2);
    expect(r.suggested).toHaveLength(10);
  });

  it('keeps the current suggestion in suggested', () => {
    const r = reapplySuggestions(['o0', 'sg-cur', 'o1'], 1, ['sg-cur'], every2);
    expect(r.context).toEqual(['o0', 'sg-cur', 'o1']);
    expect(r.suggested).toEqual(['sg-cur']);
  });
});

describe('refill helpers', () => {
  it('pendingCount skips the current one', () => {
    const p = { queue: [], context: ['a', 's1', 'b', 's2'], index: 1, suggested: ['s1', 's2'] };
    expect(pendingCount(p)).toBe(1);
  });

  it('shouldRefill and refillSize', () => {
    expect(shouldRefill(2, true, false)).toBe(true);
    expect(shouldRefill(3, true, false)).toBe(false);
    expect(shouldRefill(0, false, false)).toBe(false);
    expect(shouldRefill(0, true, true)).toBe(false);
    expect(refillSize(4)).toBe(6);
    expect(refillSize(12)).toBe(0);
  });

  it('placeRefill keeps the head, spreads picks and keeps own songs', () => {
    const upcoming = ['o1', 's1', 'o2', 'o3', 'o4', 'o5', 'o6'];
    const out = placeRefill(upcoming, new Set(['s1']), ['n1', 'n2'], () => 0);
    expect(out.slice(0, 2)).toEqual(['o1', 's1']);
    expect(out.filter((id) => id.startsWith('o'))).toEqual(['o1', 'o2', 'o3', 'o4', 'o5', 'o6']);
    expect(out).toContain('n1');
    expect(out).toContain('n2');
  });
});
