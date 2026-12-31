import { useT } from '../../i18n';
import { useNotices } from '../../stores/notices';
import { recapVisible, useStats } from '../../stores/stats';
import { toast } from '../../stores/ui';
import { HomeCard } from './HomeCard';

/** Says what the notifications are for before Android asks. */
export function NoticesAskCard() {
  const t = useT();
  const recapOn = useStats((s) => recapVisible(s.consent));
  const recaps = useNotices((s) => s.recaps) && recapOn;

  async function allow() {
    await useNotices.getState().askPermission();
    // Android may refuse without asking anything: say where to turn them on.
    if (!useNotices.getState().granted) toast(t('notices.permissionHelp'));
  }

  return (
    <HomeCard
      title={t('notices.askTitle')}
      text={t(recaps ? 'notices.askText' : 'notices.askTextUpdates')}
    >
      <button className="btn primary small" onClick={() => void allow()}>
        {t('notices.askYes')}
      </button>
      <button className="btn small" onClick={() => useNotices.getState().declineAsk()}>
        {t('notices.askNo')}
      </button>
    </HomeCard>
  );
}
