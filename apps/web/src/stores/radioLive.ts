import { create } from 'zustand';
import { t } from '../i18n';

export type RadioFault = 'offline' | 'interrupted' | 'unreachable' | 'httpOnly';

export interface RadioLiveState {
  key: string | null; // station these values belong to
  status: 'ok' | 'reconnecting' | 'waitingNetwork' | 'failed';
  fault: RadioFault | null; // only with 'failed'
  nowTitle: string | null; // as the station sends it
}

export const useRadioLive = create<RadioLiveState>(() => ({
  key: null,
  status: 'ok',
  fault: null,
  nowTitle: null,
}));

/** What to show under the name of station `key` right now; null for the usual text. */
export function liveText(live: RadioLiveState, key: string): string | null {
  if (live.key !== key) return null;
  if (live.status === 'reconnecting' || live.status === 'waitingNetwork') {
    return t('radioLive.reconnecting');
  }
  if (live.status !== 'ok' || !live.nowTitle) return null;
  return t('radioLive.nowLive', { title: live.nowTitle });
}
