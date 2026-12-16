import { create } from 'zustand';
import { t } from '../i18n';
import { loadValue, savePref } from '../lib/storage';
import { buildRecap, periodRange, type RecapPeriod, type RecapSummary } from '../stats/recap';
import { idbStatsRepo, type StatsRepo } from '../stats/repo';
import { getStudyRepo } from '../study/repo';
import { useGroups } from './groups';
import { toast } from './ui';

export type StatsConsent = 'unset' | 'legacy' | 'on' | 'off';

interface StatsState {
  consent: StatsConsent;
  /**
   * On: Recap plus anonymous sending. Off clears the history, unless sharing with groups still
   * needs it or keepHistory is passed (a legacy "no"); false if clearing failed.
   */
  setEnabled(on: boolean, opts?: { keepHistory?: boolean }): Promise<boolean>;
  /** Keeps the consent; true = ok. */
  clearHistory(): Promise<boolean>;
  loadRecap(period: RecapPeriod): Promise<RecapSummary>;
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

export const useStats = create<StatsState>()((set, get) => ({
  consent: loadConsent(),

  async setEnabled(on, opts) {
    const keep = !on && opts?.keepHistory === true;
    const consent: StatsConsent = on ? 'on' : 'off';
    savePref(CONSENT_KEY, consent);
    savePref(HISTORY_KEPT_KEY, keep);
    set({ consent });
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
}));
