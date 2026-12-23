import { describe, expect, it } from 'vitest';
import { expiredSuggestions, SUGGESTION_TTL_MS } from '../src/similar/expiry';
import { protectedSuggestions, setProtectedSuggestions } from '../src/similar/protect';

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

  it('never expires a protected one', () => {
    const records = [rec('played', 0), rec('unplayed', null)];
    const all = new Set(['played', 'unplayed']);
    expect(expiredSuggestions(records, 99_999_999, empty, null, all)).toEqual([]);
    expect(expiredSuggestions(records, 99_999_999, empty, null)).toEqual(['played', 'unplayed']);
  });
});

describe('protectedSuggestions', () => {
  it('is empty until a provider is set', () => {
    expect(protectedSuggestions().size).toBe(0);
    setProtectedSuggestions(() => new Set(['a']));
    expect([...protectedSuggestions()]).toEqual(['a']);
  });
});
