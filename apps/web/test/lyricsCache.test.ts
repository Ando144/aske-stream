import { describe, expect, it } from 'vitest';
import { isCacheFresh, LYRICS_MISS_TTL_MS } from '../src/lyrics/cache';

describe('isCacheFresh', () => {
  const found = {
    trackId: 't',
    fetchedAt: 0,
    result: { synced: null, plain: 'x', instrumental: false },
  };
  const miss = { trackId: 't', fetchedAt: 1000, result: null };
  it('found never expires', () => expect(isCacheFresh(found, 1e15)).toBe(true));
  it('miss is fresh for 7 days', () => {
    expect(isCacheFresh(miss, 1000 + LYRICS_MISS_TTL_MS - 1)).toBe(true);
  });
  it('miss expires after 7 days', () => {
    expect(isCacheFresh(miss, 1000 + LYRICS_MISS_TTL_MS)).toBe(false);
  });
});
