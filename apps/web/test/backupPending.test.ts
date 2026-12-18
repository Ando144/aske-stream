import { describe, expect, it } from 'vitest';
import { pendingFromPlan, remainingLikes, shouldAutoStart } from '../src/backup/pending';
import type { PendingSong, RestorePlan } from '../src/backup/types';

const song = (id: string, liked = false): PendingSong => ({
  videoId: id,
  title: id,
  artist: 'a',
  liked,
});
const plan = {
  pending: [song('a', true), song('b'), song('c', true)],
  pendingPlaylists: [{ name: 'P', items: [song('a', true), song('b')] }],
} as unknown as RestorePlan;

describe('pendingFromPlan', () => {
  it('separates playlists from loose songs and collects likes', () => {
    const p = pendingFromPlan(plan, 'wifi', 5);
    expect(p.mode).toBe('wifi');
    expect(p.createdAt).toBe(5);
    expect(p.playlists).toHaveLength(1);
    expect(p.loose.map((s) => s.videoId)).toEqual(['c']);
    expect(p.likes).toEqual(['a', 'c']);
  });
});

describe('remainingLikes', () => {
  it('applies the present ones and keeps the rest', () => {
    expect(remainingLikes(['a', 'b', 'c'], (id) => id === 'b')).toEqual({
      apply: ['b'],
      keep: ['a', 'c'],
    });
  });
});

describe('shouldAutoStart', () => {
  const p = pendingFromPlan(plan, 'wifi');
  it('needs wifi mode and confirmed wifi', () => {
    expect(shouldAutoStart(p, true)).toBe(true);
    expect(shouldAutoStart(p, false)).toBe(false);
    expect(shouldAutoStart(p, undefined)).toBe(false);
    expect(shouldAutoStart({ ...p, mode: 'later' }, true)).toBe(false);
    expect(shouldAutoStart(null, true)).toBe(false);
  });
});
