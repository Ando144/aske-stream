import { useEffect } from 'react';
import { useT } from '../../i18n';
import { markNoticeSeen } from '../../native/notices';
import { useNotices } from '../../stores/notices';
import { useUpdater } from '../../stores/updater';
import { UpdateSteps } from '../AppUpdatePanel';
import { HomeCard } from './HomeCard';

/** A newer version: on the home screen it can be left for later, in Settings it stays. */
export function UpdateCard({ version, pinned = false }: { version: string; pinned?: boolean }) {
  const t = useT();
  const status = useUpdater((s) => s.status);
  const error = useUpdater((s) => s.error);

  useEffect(() => {
    void markNoticeSeen(`v:${version}`);
  }, [version]);

  return (
    <HomeCard title={t('update.available', { version })}>
      {status === 'error' && (
        <p className="error-text small" role="alert">
          {t('update.error', { error: error ?? '' })}
        </p>
      )}
      <UpdateSteps />
      {!pinned && status !== 'downloading' && (
        <button className="btn small" onClick={() => useNotices.getState().postpone(version)}>
          {t('notices.updateLater')}
        </button>
      )}
    </HomeCard>
  );
}
