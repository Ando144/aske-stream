import { t, useI18n } from '../i18n';
import { configureNotices, type NoticesConfig } from '../native/notices';
import { isNative } from '../native/platform';
import { useNotices } from '../stores/notices';
import { usePlayer } from '../stores/player';
import { recapVisible, useStats, type StatsConsent } from '../stores/stats';

/** Keeps the phone's notification jobs told: the native side cannot read the app's data. */

const MONTHS_SENT = 13;

export function buildNoticesConfig(s: {
  updates: boolean;
  recaps: boolean;
  consent: StatsConsent;
  playMonths: string[];
}): NoticesConfig {
  return {
    updates: s.updates,
    recaps: s.recaps && recapVisible(s.consent),
    playMonths: s.playMonths.slice(-MONTHS_SENT),
    texts: {
      updatesChannel: t('notices.native.updatesChannel'),
      recapsChannel: t('notices.native.recapsChannel'),
      updateTitle: t('notices.native.updateTitle'),
      updateText: t('notices.native.updateText'),
      monthTitle: t('notices.native.monthTitle'),
      monthText: t('notices.native.monthText'),
      yearTitle: t('notices.native.yearTitle'),
      yearText: t('notices.native.yearText'),
    },
  };
}

function currentMonth(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}

/** Sends the configuration at start and whenever something in it changes. */
export function startNoticesSync(): () => void {
  if (!isNative) return () => {};
  let sent = '';
  const push = () => {
    const { updates, recaps, playMonths } = useNotices.getState();
    if (!playMonths) return;
    const { consent } = useStats.getState();
    const config = buildNoticesConfig({ updates, recaps, consent, playMonths });
    const next = JSON.stringify(config);
    if (next === sent) return;
    sent = next;
    void configureNotices(config);
  };
  const reload = () => void useNotices.getState().refreshPlayMonths();
  const stops = [
    useNotices.subscribe(push),
    useI18n.subscribe(push),
    useStats.subscribe((s, before) => {
      if (s.consent === before.consent) return;
      push();
      reload();
    }),
    // A new song means the one before may be the month's first record.
    usePlayer.subscribe((s, before) => {
      if (s.currentId === before.currentId) return;
      if (!useNotices.getState().playMonths?.includes(currentMonth())) reload();
    }),
  ];
  document.addEventListener('visibilitychange', reload);
  reload();
  push();
  return () => {
    stops.forEach((stop) => stop());
    document.removeEventListener('visibilitychange', reload);
  };
}
