import type { SessionInfo } from '@aske/shared';
import { describe, expect, it } from 'vitest';
import { t } from '../src/i18n';
import { isPhone, lastUsedText, sessionName } from '../src/lib/sessions';

const session = (data: Partial<SessionInfo>): SessionInfo => ({
  id: 'a',
  name: null,
  kind: 'app',
  os: '',
  label: '',
  createdAt: 0,
  lastUsedAt: 0,
  current: false,
  ...data,
});

describe('isPhone', () => {
  it('counts the app and browsers on phones and tablets', () => {
    expect(isPhone(session({}))).toBe(true);
    for (const os of ['Android', 'iPhone', 'iPad']) {
      expect(isPhone(session({ kind: 'browser', os }))).toBe(true);
    }
    expect(isPhone(session({ kind: 'browser', os: 'Windows' }))).toBe(false);
  });
});

describe('sessionName', () => {
  it('prefers the name the user gave', () => {
    const named = session({ name: 'Ane', os: 'Android', label: 'Pixel 8' });
    expect(sessionName(named, t)).toBe('Ane');
  });

  it('joins system and model for the app', () => {
    expect(sessionName(session({ os: 'Android', label: 'Pixel 8' }), t)).toBe('Android · Pixel 8');
    expect(sessionName(session({ os: 'Android' }), t)).toBe('Android');
  });

  it('says which browser on which system', () => {
    const browser = session({ kind: 'browser', os: 'Windows', label: 'Chrome' });
    expect(sessionName(browser, t)).toBe(
      t('sessions.browserOn', { browser: 'Chrome', os: 'Windows' }),
    );
    expect(sessionName(session({ kind: 'browser', label: 'Chrome' }), t)).toBe('Chrome');
  });

  it('admits when nothing is known', () => {
    expect(sessionName(session({ kind: 'browser' }), t)).toBe(t('sessions.unknownDevice'));
  });
});

describe('lastUsedText', () => {
  const now = new Date(2026, 2, 10, 15, 0).getTime();
  const text = (at: Date, from = now) => lastUsedText(at.getTime(), from, 'en', t);

  it('does not pretend to be precise under two hours', () => {
    expect(text(new Date(2026, 2, 10, 13, 1))).toBe(t('sessions.usedRecently'));
    const justAfterMidnight = new Date(2026, 2, 10, 0, 30).getTime();
    expect(text(new Date(2026, 2, 9, 23, 30), justAfterMidnight)).toBe(t('sessions.usedRecently'));
  });

  it('tells today and yesterday apart by calendar day', () => {
    expect(text(new Date(2026, 2, 10, 13, 0))).toBe(t('sessions.usedToday'));
    expect(text(new Date(2026, 2, 9, 23, 59))).toBe(t('sessions.usedYesterday'));
    expect(text(new Date(2026, 2, 9, 0, 0))).toBe(t('sessions.usedYesterday'));
  });

  it('gives the date for anything older', () => {
    const at = new Date(2026, 2, 8, 12, 0);
    const date = at.toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
    expect(text(at)).toBe(t('sessions.usedOn', { date }));
  });
});
