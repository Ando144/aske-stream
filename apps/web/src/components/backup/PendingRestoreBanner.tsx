import { useBackup } from '../../stores/backup';
import { useT } from '../../i18n';
import { toast } from '../../stores/ui';

export function PendingRestoreBanner() {
  const t = useT();
  const pending = useBackup((s) => s.pending);
  const songs = pending
    ? new Set(
        [...pending.playlists.flatMap((p) => p.items), ...pending.loose].map((s) => s.videoId),
      ).size
    : 0;
  if (!pending || songs === 0) return null;
  const other = pending.mode === 'wifi' ? 'later' : 'wifi';

  async function downloadNow() {
    const queued = await useBackup.getState().downloadPending();
    toast(
      t(queued === 1 ? 'backup.pending.started.one' : 'backup.pending.started', { count: queued }),
    );
  }

  return (
    <div className="banner accent">
      <div className="grow">
        <strong>
          {t(songs === 1 ? 'backup.pending.title.one' : 'backup.pending.title', { count: songs })}
        </strong>
        <p className="small">{t(`backup.pending.mode.${pending.mode}`)}</p>
        <div className="row">
          <button className="btn primary small" onClick={() => void downloadNow()}>
            {t('backup.pending.now')}
          </button>
          <button
            className="btn small"
            onClick={() => void useBackup.getState().setPendingMode(other)}
          >
            {t(other === 'wifi' ? 'backup.pending.toWifi' : 'backup.pending.toLater')}
          </button>
          <button className="btn small" onClick={() => void useBackup.getState().forgetPending()}>
            {t('backup.pending.forget')}
          </button>
        </div>
      </div>
    </div>
  );
}
