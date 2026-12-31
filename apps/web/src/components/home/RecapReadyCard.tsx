import { useEffect } from 'react';
import { useLocation } from 'wouter';
import { useI18n, useT } from '../../i18n';
import { markNoticeSeen } from '../../native/notices';
import type { ReadyRecap } from '../../stats/ready';
import { useNotices } from '../../stores/notices';
import { HomeCard } from './HomeCard';

export function RecapReadyCard({ recap }: { recap: ReadyRecap }) {
  const t = useT();
  const language = useI18n((s) => s.language);
  const [, navigate] = useLocation();

  useEffect(() => {
    void markNoticeSeen(recap.key);
  }, [recap.key]);

  const title =
    recap.kind === 'year'
      ? t('notices.recapYear', { year: recap.year })
      : t('notices.recapMonth', {
          month: new Date(recap.year, recap.month - 1).toLocaleDateString(language, {
            month: 'long',
          }),
        });

  function open() {
    useNotices.getState().dismissRecap(recap.key);
    navigate(
      recap.kind === 'year'
        ? `/recap/${recap.year}`
        : `/recap?month=${recap.key.slice('m:'.length)}`,
    );
  }

  return (
    <HomeCard title={title} text={t('notices.recapText')}>
      <button className="btn primary small" onClick={open}>
        {t('notices.recapOpen')}
      </button>
      <button className="btn small" onClick={() => useNotices.getState().dismissRecap(recap.key)}>
        {t('notices.recapClose')}
      </button>
    </HomeCard>
  );
}
