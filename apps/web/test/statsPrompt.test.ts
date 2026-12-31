import { describe, expect, it } from 'vitest';
import { shouldPrompt, snoozeFor, type PromptContext } from '../src/stats/prompt';

const now = Date.UTC(2026, 11, 16);
const DAY = 24 * 60 * 60 * 1000;
const base: PromptContext = {
  consent: 'unset',
  detail: 'off',
  snoozeUntil: 0,
  now,
  hasSongs: true,
  path: '/',
};

describe('shouldPrompt', () => {
  it.each([
    ['unset', 'off', true],
    ['legacy', 'off', true],
    ['on', 'ask', true],
    ['on', 'on', false],
    ['on', 'off', false],
    ['off', 'off', false],
    ['off', 'ask', false],
  ] as const)('consent %s + detail %s -> %s', (consent, detail, expected) => {
    expect(shouldPrompt({ ...base, consent, detail })).toBe(expected);
  });

  it('waits until there are songs', () => {
    expect(shouldPrompt({ ...base, hasSongs: false })).toBe(false);
  });

  it.each([
    '/recap',
    '/study',
    '/settings',
    '/settings/music',
    '/settings/library',
    '/settings/recap',
    '/settings/groups',
    '/settings/app',
    '/settings/help',
  ])('stays out of %s', (path) => {
    expect(shouldPrompt({ ...base, path })).toBe(false);
  });

  it.each([base, { ...base, consent: 'on', detail: 'ask' } as const])(
    'a question closed without an answer comes back after 3 days ($consent)',
    (ctx) => {
      const snoozeUntil = snoozeFor(now);
      expect(snoozeUntil).toBe(now + 3 * DAY);
      expect(shouldPrompt({ ...ctx, snoozeUntil, now: now + 3 * DAY - 1 })).toBe(false);
      expect(shouldPrompt({ ...ctx, snoozeUntil, now: now + 3 * DAY })).toBe(true);
    },
  );
});
