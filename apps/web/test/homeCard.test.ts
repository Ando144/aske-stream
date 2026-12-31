import { describe, expect, it } from 'vitest';
import {
  chooseHomeCard,
  pendingVersion,
  recapKeyShown,
  shouldAskNotices,
  UPDATE_LATER_MS,
  type HomeCardState,
} from '../src/notices/homeCard';

const NOW = new Date(2027, 0, 5, 12).getTime();
const recap = { kind: 'year', key: 'y:2026', year: 2026 } as const;
const everything: HomeCardState = {
  picking: false,
  version: '0.28.0',
  postponed: null,
  recap,
  dismissed: [],
  ask: true,
  now: NOW,
};

const kind = (state: Partial<HomeCardState> = {}) =>
  chooseHomeCard({ ...everything, ...state })?.kind ?? null;

describe('chooseHomeCard', () => {
  it('shows one card: update, then Recap, then the permission', () => {
    expect(kind()).toBe('update');
    expect(kind({ version: null })).toBe('recap');
    expect(kind({ version: null, recap: null })).toBe('ask');
    expect(kind({ version: null, recap: null, ask: false })).toBeNull();
  });

  it('shows nothing while picking songs for a playlist', () => {
    expect(kind({ picking: true })).toBeNull();
  });

  it('hides a postponed version for three days', () => {
    const postponed = { version: '0.28.0', until: NOW + UPDATE_LATER_MS };
    expect(kind({ postponed })).toBe('recap');
    expect(kind({ postponed, now: postponed.until })).toBe('update');
  });

  it('shows a newer version during the wait at once', () => {
    const postponed = { version: '0.28.0', until: NOW + UPDATE_LATER_MS };
    expect(kind({ postponed, version: '0.29.0' })).toBe('update');
  });

  it('does not bring back a closed Recap', () => {
    expect(kind({ version: null, dismissed: ['y:2026'] })).toBe('ask');
  });
});

describe('pendingVersion', () => {
  const latest = { version: '0.28.0', notes: '', apkUrl: 'u', apkBytes: 1, publishedAt: '' };

  it('is only a newer version the phone can install', () => {
    expect(pendingVersion({ latest, current: '0.27.0', android: null })).toBe('0.28.0');
    expect(pendingVersion({ latest, current: '0.28.0', android: null })).toBeNull();
    expect(pendingVersion({ latest, current: '0.27.0', android: { min: 8 } })).toBeNull();
    expect(pendingVersion({ latest: null, current: '0.27.0', android: null })).toBeNull();
  });
});

describe('shouldAskNotices', () => {
  const ask = { native: true, granted: false, asked: false, firstOpen: false, wanted: true };

  it('asks once, in the app, never on the first opening', () => {
    expect(shouldAskNotices(ask)).toBe(true);
    expect(shouldAskNotices({ ...ask, native: false })).toBe(false);
    expect(shouldAskNotices({ ...ask, granted: true })).toBe(false);
    expect(shouldAskNotices({ ...ask, granted: null })).toBe(false);
    expect(shouldAskNotices({ ...ask, asked: true })).toBe(false);
    expect(shouldAskNotices({ ...ask, firstOpen: true })).toBe(false);
    expect(shouldAskNotices({ ...ask, wanted: false })).toBe(false);
  });
});

describe('recapKeyShown', () => {
  it('is the year of the stories, and only the month that has just ended', () => {
    expect(recapKeyShown({ kind: 'year', year: 2026 }, NOW)).toBe('y:2026');
    expect(recapKeyShown({ kind: 'month', year: 2026, month: 12 }, NOW)).toBe('m:2026-12');
    expect(recapKeyShown({ kind: 'month', year: 2027, month: 1 }, NOW)).toBeNull();
    expect(recapKeyShown({ kind: 'month', year: 2025, month: 12 }, NOW)).toBeNull();
  });
});
