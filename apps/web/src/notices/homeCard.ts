import { compareVersions, type ReleaseInfo } from '../native/releases';
import type { ReadyRecap } from '../stats/ready';
import type { RecapPeriod } from '../stats/recap';

/** Which single card the home screen shows (pure). */

export const UPDATE_LATER_MS = 3 * 24 * 60 * 60 * 1000;

/** "Later" on the update card: hides that version until `until`. */
export interface Postponed {
  version: string;
  until: number;
}

export type HomeCard =
  { kind: 'update'; version: string } | { kind: 'recap'; recap: ReadyRecap } | { kind: 'ask' };

export interface HomeCardState {
  /** Songs are being picked for a playlist. */
  picking: boolean;
  version: string | null;
  postponed: Postponed | null;
  /** The finished Recap, only when the person may and wants to hear about it. */
  recap: ReadyRecap | null;
  dismissed: string[];
  ask: boolean;
  now: number;
}

/** The newer version this phone can install, or null. */
export function pendingVersion(u: {
  latest: ReleaseInfo | null;
  current: string;
  android: object | null;
}): string | null {
  if (!u.latest || u.android || compareVersions(u.latest.version, u.current) <= 0) return null;
  return u.latest.version;
}

export function chooseHomeCard(s: HomeCardState): HomeCard | null {
  if (s.picking) return null;
  const { version, postponed, recap } = s;
  if (version && !(postponed?.version === version && s.now < postponed.until)) {
    return { kind: 'update', version };
  }
  if (recap && !s.dismissed.includes(recap.key)) return { kind: 'recap', recap };
  return s.ask ? { kind: 'ask' } : null;
}

/** Whether to explain the notifications and offer Android's question. */
export function shouldAskNotices(s: {
  native: boolean;
  /** null while it is still unknown. */
  granted: boolean | null;
  asked: boolean;
  firstOpen: boolean;
  /** Some notification is switched on. */
  wanted: boolean;
}): boolean {
  return s.native && s.granted === false && !s.asked && !s.firstOpen && s.wanted;
}

/** The notification key of the Recap on screen, or null if it is a month that has no notice now. */
export function recapKeyShown(period: RecapPeriod, now: number): string | null {
  if (period.kind === 'year') return `y:${period.year}`;
  const today = new Date(now);
  const last = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  if (period.year !== last.getFullYear() || period.month !== last.getMonth() + 1) return null;
  return `m:${period.year}-${String(period.month).padStart(2, '0')}`;
}
