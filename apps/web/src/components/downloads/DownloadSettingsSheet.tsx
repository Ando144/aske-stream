import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../../api/client';
import { useT } from '../../i18n';
import { formatBytes } from '../../lib/format';
import { useDownloads } from '../../stores/downloads';
import { useSetup } from '../../stores/setup';
import { Sheet } from '../Sheet';
import { EnginePanel } from './EnginePanel';

function useCloudUsage(home: string | undefined) {
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const jobsDone = useDownloads((s) => s.jobs.filter((j) => j.status === 'done').length);
  useEffect(() => {
    if (home !== 'cloudflare') return;
    api
      .storage()
      .then((st) => setUsage({ used: st.usedBytes, limit: st.limitBytes }))
      // The usage line is informative: without it the sheet still works.
      .catch((err: unknown) => console.warn(err));
  }, [home, jobsDone]);
  return usage;
}

/** Where downloaded songs go (and, with Cloudflare, whether to keep a copy here). */
function WherePanel() {
  const t = useT();
  const keepOffline = useDownloads((s) => s.keepOffline);
  const home = useSetup((s) => s.config?.home);
  const usage = useCloudUsage(home);
  return (
    <div className="panel small">
      <div>
        {home === 'cloudflare'
          ? t('dl.whereCloud')
          : home === 'drive'
            ? t('dl.whereDrive')
            : t('dl.whereDevice')}
      </div>
      {usage && (
        <div className="muted">
          {t('dl.cloudUsed', { used: formatBytes(usage.used), limit: formatBytes(usage.limit) })}
        </div>
      )}
      {(home === 'cloudflare' || home === 'drive') && (
        <label className="row" style={{ marginTop: 8 }}>
          <input
            type="checkbox"
            checked={keepOffline}
            onChange={(e) => useDownloads.getState().setKeepOffline(e.target.checked)}
          />
          {t('dl.keepOffline')}
        </label>
      )}
    </div>
  );
}

export function DownloadSettingsSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <Sheet label={t('dlh.settingsTitle')} onClose={onClose}>
      <div className="dlh-sheet">
        <header className="dlh-sheet-head">
          <h2>{t('dlh.settingsTitle')}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('common.close')}
            onClick={onClose}
          >
            <X size={20} aria-hidden />
          </button>
        </header>
        <WherePanel />
        <EnginePanel />
      </div>
    </Sheet>
  );
}
