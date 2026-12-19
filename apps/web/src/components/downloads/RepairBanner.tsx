import { useMemo } from 'react';
import { splitBroken } from '../../downloads/health';
import { useT } from '../../i18n';
import { useLibrary } from '../../stores/library';
import { useRepair } from '../../stores/repair';
import { useWorkerFeature } from '../../stores/workerFeatures';
import { Cover } from '../Cover';
import { HelpButton } from '../HelpSheet';

export function RepairBanner() {
  const t = useT();
  const broken = useRepair((s) => s.broken);
  const tracks = useLibrary((s) => s.tracks);
  const canRedownload = useWorkerFeature('redownload');
  const { refetch, reimport } = useMemo(
    () => splitBroken(Object.values(tracks), broken),
    [tracks, broken],
  );
  const count = refetch.length + reimport.length;
  if (count === 0) return null;

  return (
    <div className="banner accent">
      <div className="grow">
        <strong>{t(count === 1 ? 'repair.banner.one' : 'repair.banner', { count })}</strong>
        <HelpButton id="repair-songs" />
        {reimport.length > 0 && (
          <details>
            <summary className="small">
              {t(reimport.length === 1 ? 'repair.reimport.one' : 'repair.reimport', {
                count: reimport.length,
              })}
            </summary>
            <ul className="list">
              {reimport.map((track) => (
                <li key={track.id} className="row">
                  <Cover trackId={track.id} hasCover={track.hasCover} size={32} />
                  <span className="small">{track.title}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <div className="row">
          {canRedownload && refetch.length > 0 && (
            <button
              className="btn primary small"
              onClick={() => void useRepair.getState().repairAll()}
            >
              {t('repair.redownload')}
            </button>
          )}
          <button className="btn small" onClick={() => void useRepair.getState().dismiss()}>
            {t('repair.dismiss')}
          </button>
        </div>
      </div>
    </div>
  );
}
