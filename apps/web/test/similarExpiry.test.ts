import { describe, expect, it } from 'vitest';
import { expiredSuggestions, SUGGESTION_TTL_MS } from '../src/similar/expiry';

const rec = (id: string, playedAt: number | null) => ({ id, addedAt: 0, playedAt });
const empty = new Set<string>();

describe('expiredSuggestions', () => {
  it('expires exactly at 15 minutes after playing', () => {
    const now = 10_000_000;
    expect(
      expiredSuggestions([rec('a', now - SUGGESTION_TTL_MS + 1000)], now, empty, null),
    ).toEqual([]);
    expect(expiredSuggestions([rec('a', now - SUGGESTION_TTL_MS)], now, empty, null)).toEqual([
      'a',
    ]);
  });

  it('never expires the current one', () => {
    expect(expiredSuggestions([rec('a', 0)], 99_999_999, empty, 'a')).toEqual([]);
  });

  it('expires unplayed ones removed from the list, keeps pending ones', () => {
    const records = [rec('gone', null), rec('pending', null)];
    expect(expiredSuggestions(records, 5, new Set(['pending']), null)).toEqual(['gone']);
  });
});
