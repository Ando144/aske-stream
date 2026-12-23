import type { SessionInfo } from '@aske/shared';
import type { Language, Translate } from '../i18n';

/** The server only notes the last use once an hour: anything this close is "a moment ago". */
const RECENT_MS = 2 * 60 * 60 * 1000;

/** The name the user gave, or one built from what is known about the device. */
export function sessionName(session: SessionInfo, t: Translate): string {
  const { name, kind, os, label } = session;
  if (name) return name;
  if (kind === 'browser' && os && label) return t('sessions.browserOn', { browser: label, os });
  return [os, label].filter(Boolean).join(' · ') || t('sessions.unknownDevice');
}

/** A browser on a phone is still a phone. */
export const isPhone = ({ kind, os }: SessionInfo) =>
  kind === 'app' || ['Android', 'iPhone', 'iPad'].includes(os);

export function lastUsedText(at: number, now: number, language: Language, t: Translate): string {
  if (now - at < RECENT_MS) return t('sessions.usedRecently');
  const day = new Date(at).toDateString();
  const reference = new Date(now);
  if (day === reference.toDateString()) return t('sessions.usedToday');
  reference.setDate(reference.getDate() - 1);
  if (day === reference.toDateString()) return t('sessions.usedYesterday');
  const date = new Date(at).toLocaleDateString(language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return t('sessions.usedOn', { date });
}
