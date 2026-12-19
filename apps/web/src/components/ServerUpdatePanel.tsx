import { useEffect } from 'react';
import { Server } from 'lucide-react';
import type { WorkerFeature } from '@aske/shared/workerFeatures';
import { useLocation } from 'wouter';
import { HelpButton } from './HelpSheet';
import { useT } from '../i18n';
import { isNative } from '../native/platform';
import { useServerUpdate } from '../stores/serverUpdate';

/** Settings → Cloudflare: server version and, when it is old, how to update it. */
export function ServerUpdatePanel() {
  const t = useT();
  const [, navigate] = useLocation();
  const serverVersion = useServerUpdate((s) => s.serverVersion);
  // Not tied to the banner dismissal: Settings always tells the truth.
  const behind = useServerUpdate((s) => s.behind);
  const missing = useServerUpdate((s) => s.missing);
  const hasMissing = missing.length > 0;
  const canUpdate = hasMissing || behind;

  useEffect(() => {
    void useServerUpdate.getState().check();
  }, []);

  return (
    <div className="panel">
      <div className="setting">
        <Server size={20} className="muted" />
        <div className="grow">
          <div>{t('serverUpdate.title')}</div>
          <div className="faint small">
            {t('serverUpdate.versions', {
              server: serverVersion || t('serverUpdate.unknownVersion'),
              app: __APP_VERSION__,
            })}
          </div>
          {!hasMissing && (
            <div className="faint small">
              {t(behind ? 'oldWorker.optional' : 'serverUpdate.upToDate')}
            </div>
          )}
        </div>
        {canUpdate && isNative && (
          <button className="btn small primary" onClick={() => navigate('/server-update')}>
            {t('serverUpdate.button')}
          </button>
        )}
      </div>
      {hasMissing && <MissingFeatures missing={missing} />}
      {canUpdate && !isNative && <p className="faint small">{t('serverUpdate.webOnly')}</p>}
      {hasMissing && <HelpButton id="cloudflare-old" />}
      {!hasMissing && behind && <HelpButton id="cloudflare-update" />}
    </div>
  );
}

function MissingFeatures({ missing }: { missing: WorkerFeature[] }) {
  const t = useT();
  return (
    <div>
      <div>{t('oldWorker.title')}</div>
      <p className="faint small">{t('oldWorker.intro')}</p>
      <ul className="faint small">
        {missing.map((feature) => (
          <li key={feature}>{t(`oldWorker.feature.${feature}`)}</li>
        ))}
      </ul>
      <p className="faint small">{t('oldWorker.keep')}</p>
      {isNative && <p className="faint small">{t('oldWorker.howNative')}</p>}
    </div>
  );
}
