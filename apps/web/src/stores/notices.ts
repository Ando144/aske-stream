import { create } from 'zustand';
import { loadValue, savePref } from '../lib/storage';
import { markNoticeSeen, noticesGranted, requestNotices } from '../native/notices';
import { recapKeyShown, UPDATE_LATER_MS, type Postponed } from '../notices/homeCard';
import type { RecapPeriod } from '../stats/recap';
import { useStats } from './stats';

/** Notification switches and what the home cards have already been told. */

const KEYS = {
  updates: 'notices-updates',
  recaps: 'notices-recaps',
  asked: 'notices-ask-done',
  opened: 'notices-opened',
  dismissed: 'notices-recap-done',
  postponed: 'notices-update-later',
} as const;

const DISMISSED_KEPT = 12;

interface NoticesState {
  updates: boolean;
  recaps: boolean;
  /** Android's permission; null until read, false on the web. */
  granted: boolean | null;
  asked: boolean;
  firstOpen: boolean;
  dismissed: string[];
  postponed: Postponed | null;
  /** Months ('2026-12') with music; null until read. */
  playMonths: string[] | null;
  setUpdates(on: boolean): void;
  setRecaps(on: boolean): void;
  refreshGranted(): Promise<void>;
  refreshPlayMonths(): Promise<void>;
  askPermission(): Promise<void>;
  declineAsk(): void;
  dismissRecap(key: string): void;
  /** The person is looking at this Recap: it needs no card nor notification. */
  recapShown(period: RecapPeriod): void;
  postpone(version: string): void;
}

const firstOpen = !loadValue(KEYS.opened, false);
savePref(KEYS.opened, true);

export const useNotices = create<NoticesState>()((set, get) => ({
  updates: loadValue(KEYS.updates, true),
  recaps: loadValue(KEYS.recaps, true),
  granted: null,
  asked: loadValue(KEYS.asked, false),
  firstOpen,
  dismissed: loadValue<string[]>(KEYS.dismissed, []),
  postponed: loadValue<Postponed | null>(KEYS.postponed, null),
  playMonths: null,

  setUpdates(updates) {
    savePref(KEYS.updates, updates);
    set({ updates });
  },

  setRecaps(recaps) {
    savePref(KEYS.recaps, recaps);
    set({ recaps });
  },

  async refreshGranted() {
    set({ granted: await noticesGranted() });
  },

  async refreshPlayMonths() {
    try {
      set({ playMonths: await useStats.getState().loadPlayMonths() });
    } catch (err) {
      console.error('Could not read the months with music', err);
      set({ playMonths: get().playMonths ?? [] });
    }
  },

  async askPermission() {
    get().declineAsk();
    set({ granted: await requestNotices() });
  },

  declineAsk() {
    savePref(KEYS.asked, true);
    set({ asked: true });
  },

  dismissRecap(key) {
    if (get().dismissed.includes(key)) return;
    const dismissed = [...get().dismissed, key].slice(-DISMISSED_KEPT);
    savePref(KEYS.dismissed, dismissed);
    set({ dismissed });
  },

  recapShown(period) {
    const key = recapKeyShown(period, Date.now());
    if (!key) return;
    get().dismissRecap(key);
    void markNoticeSeen(key);
  },

  postpone(version) {
    const postponed = { version, until: Date.now() + UPDATE_LATER_MS };
    savePref(KEYS.postponed, postponed);
    set({ postponed });
  },
}));
