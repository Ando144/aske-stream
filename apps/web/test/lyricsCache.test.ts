import { describe, expect, it } from 'vitest';
import { isCacheFresh, LYRICS_MATCHER_VERSION, LYRICS_MISS_TTL_MS } from '../src/lyrics/cache';

describe('isCacheFresh', () => {
  const found = {
    trackId: 't',
    fetchedAt: 0,
    result: { synced: null, plain: 'x', instrumental: false },
  };
  const miss = { trackId: 't', fetchedAt: 1000, result: null };
  it('found never expires', () => expect(isCacheFresh(found, 1e15)).toBe(true));
  it('synced lyrics found by older matching rules are looked up again', () => {
    const synced = {
      ...found,
      result: { synced: [{ timeMs: 0, text: 'x' }], plain: null, instrumental: false },
    };
    expect(isCacheFresh(synced, 1)).toBe(false);
    expect(isCacheFresh({ ...synced, matcher: LYRICS_MATCHER_VERSION }, 1)).toBe(true);
  });
  it('miss is fresh for 7 days', () => {
    expect(isCacheFresh(miss, 1000 + LYRICS_MISS_TTL_MS - 1)).toBe(true);
  });
  it('miss expires after 7 days', () => {
    expect(isCacheFresh(miss, 1000 + LYRICS_MISS_TTL_MS)).toBe(false);
  });
});
