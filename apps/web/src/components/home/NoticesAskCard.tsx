import { useT } from '../../i18n';
import { useNotices } from '../../stores/notices';
import { recapVisible, useStats } from '../../stores/stats';
import { HomeCard } from './HomeCard';

/** Says what the notifications are for before Android asks. */
export function NoticesAskCard() {
  const t = useT();
  const recapOn = useStats((s) => recapVisible(s.consent));
  const recaps = useNotices((s) => s.recaps) && recapOn;

  return (
    <HomeCard
      title={t('notices.askTitle')}
      text={t(recaps ? 'notices.askText' : 'notices.askTextUpdates')}
    >
      <button
        className="btn primary small"
        onClick={() => void useNotices.getState().askPermission()}
      >
        {t('notices.askYes')}
      </button>
      <button className="btn small" onClick={() => useNotices.getState().declineAsk()}>
        {t('notices.askNo')}
      </button>
    </HomeCard>
  );
}
