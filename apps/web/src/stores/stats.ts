import { create } from 'zustand';
import { t } from '../i18n';
import { loadValue, savePref } from '../lib/storage';
import { buildInsights, playMonthsOf, type Insights } from '../stats/insights';
import { buildRecap, periodRange, type RecapPeriod, type RecapSummary } from '../stats/recap';
import { idbStatsRepo, type StatsRepo } from '../stats/repo';
import { getStudyRepo } from '../study/repo';
import { useGroups } from './groups';
import { toast } from './ui';

export type StatsConsent = 'unset' | 'legacy' | 'on' | 'off';

export type ExtraConsent = 'ask' | 'on' | 'off';

interface StatsState {
  consent: StatsConsent;
  /** Permission for the extended data, on top of an 'on' consent. */
  extra: ExtraConsent;
  setExtra(on: boolean): void;
  /** Permission for the data of the updated policy (day by day, successes, set-up). */
  detail: ExtraConsent;
  /** Says yes to the updated policy, which includes the extended data. */
  acceptUpdate(): void;
  /**
   * On: Recap plus anonymous sending. Off clears the history, unless sharing with groups still
   * needs it or keepHistory is passed (a legacy "no"); false if clearing failed.
   */
  setEnabled(on: boolean, opts?: { keepHistory?: boolean }): Promise<boolean>;
  /** Keeps the consent; true = ok. */
  clearHistory(): Promise<boolean>;
  loadRecap(period: RecapPeriod): Promise<RecapSummary>;
  loadInsights(period: RecapPeriod): Promise<Insights>;
  /** Months ('2026-12') of the whole history with some listen that was not skipped. */
  loadPlayMonths(): Promise<string[]>;
}

let repo: StatsRepo = idbStatsRepo;

/** Tests only. */
export function setStatsRepo(next: StatsRepo): void {
  repo = next;
}

export function getStatsRepo(): StatsRepo {
  return repo;
}

const CONSENT_KEY = 'stats-consent-v2';
/** Set by a legacy "no": that history outlives both permissions until the person deletes it. */
const HISTORY_KEPT_KEY = 'stats-history-kept';
const CONSENTS: readonly string[] = ['unset', 'legacy', 'on', 'off'];

function deriveFromOldConsent(): StatsConsent {
  const old = loadValue<string>('stats-consent', 'unset');
  if (old === 'on') return 'legacy';
  return old === 'off' ? 'off' : 'unset';
}

function loadConsent(): StatsConsent {
  const saved = loadValue<string | null>(CONSENT_KEY, null);
  if (saved !== null && CONSENTS.includes(saved)) return saved as StatsConsent;
  const derived = deriveFromOldConsent();
  savePref(CONSENT_KEY, derived);
  return derived;
}

const EXTRA_KEY = 'stats-extra-consent';
const DETAIL_KEY = 'stats-detail-consent';
const EXTRAS: readonly string[] = ['ask', 'on', 'off'];

/** An 'on' given before that data existed did not cover it, so it is asked for. */
function loadLevel(key: string, consent: StatsConsent): ExtraConsent {
  const saved = loadValue<string | null>(key, null);
  if (saved !== null && EXTRAS.includes(saved)) return saved as ExtraConsent;
  const derived: ExtraConsent = consent === 'on' ? 'ask' : 'off';
  savePref(key, derived);
  return derived;
}

export function maySendExtra(c: StatsConsent, e: ExtraConsent): boolean {
  return c === 'on' && e === 'on';
}

/** Whether the data of the updated policy may be collected and sent now. */
export function detailAllowed(): boolean {
  const { consent, extra, detail } = useStats.getState();
  return maySendExtra(consent, extra) && detail === 'on';
}

export function recapVisible(c: StatsConsent): boolean {
  return c === 'on' || c === 'legacy';
}

/** An old Recap consent never covered sending anything, so only an explicit 'on' counts. */
export function maySendTelemetry(c: StatsConsent): boolean {
  return c === 'on';
}

export function isRecording(): boolean {
  return recapVisible(useStats.getState().consent) || useGroups.getState().consent === 'on';
}

/** For when a permission has just been switched off; false if clearing failed. */
export async function clearHistoryIfUnused(): Promise<boolean> {
  if (isRecording() || loadValue<boolean>(HISTORY_KEPT_KEY, false)) return true;
  return useStats.getState().clearHistory();
}

const initialConsent = loadConsent();

export const useStats = create<StatsState>()((set, get) => ({
  consent: initialConsent,
  extra: loadLevel(EXTRA_KEY, initialConsent),
  detail: loadLevel(DETAIL_KEY, initialConsent),

  setExtra(on) {
    if (get().consent !== 'on') return;
    const extra: ExtraConsent = on ? 'on' : 'off';
    savePref(EXTRA_KEY, extra);
    set({ extra });
  },

  acceptUpdate() {
    if (get().consent !== 'on') return;
    savePref(EXTRA_KEY, 'on');
    savePref(DETAIL_KEY, 'on');
    set({ extra: 'on', detail: 'on' });
  },

  async setEnabled(on, opts) {
    const keep = !on && opts?.keepHistory === true;
    const consent: StatsConsent = on ? 'on' : 'off';
    const extra: ExtraConsent = on ? 'on' : 'off';
    savePref(CONSENT_KEY, consent);
    savePref(EXTRA_KEY, extra);
    savePref(DETAIL_KEY, extra);
    savePref(HISTORY_KEPT_KEY, keep);
    set({ consent, extra, detail: extra });
    if (on || keep || useGroups.getState().consent === 'on') return true;
    return get().clearHistory();
  },

  async clearHistory() {
    try {
      await repo.clear();
      await getStudyRepo().clear();
      savePref(HISTORY_KEPT_KEY, false);
      return true;
    } catch (err) {
      console.error('Could not clear the listening history', err);
      toast(t('stats.err.clear'), 'error');
      return false;
    }
  },

  async loadRecap(period) {
    const { from, to } = periodRange(period);
    return buildRecap(await repo.listBetween(from, to), period);
  },

  async loadInsights(period) {
    const { to } = periodRange(period);
    return buildInsights(await repo.listBetween(0, to), period, Date.now());
  },

  async loadPlayMonths() {
    return playMonthsOf(await repo.listBetween(0, Infinity));
  },
}));
