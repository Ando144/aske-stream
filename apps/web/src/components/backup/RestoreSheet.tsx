import { useBackup, type RestoreWhen } from '../../stores/backup';
import { useT, type MessageKey, type Translate } from '../../i18n';
import { isNative } from '../../native/platform';
import { toast } from '../../stores/ui';
import { GeneratedArt } from '../art/GeneratedArt';
import { HelpButton } from '../HelpSheet';
import { Sheet } from '../Sheet';
import type { RestorePlan } from '../../backup/types';

const plural = (t: Translate, key: string, count: number) =>
  t((count === 1 ? `${key}.one` : key) as MessageKey, { count });

function Summary({ plan }: { plan: RestorePlan }) {
  const t = useT();
  const c = plan.counts;
  const rows: [string, number][] = [
    ['backup.sheet.present', c.songsPresent],
    ['backup.sheet.toDownload', c.songsToDownload],
    ['backup.sheet.playlistsNew', c.playlistsNew],
    ['backup.sheet.playlistsMerged', c.playlistsMerged],
    ['backup.sheet.stations', c.stationsNew],
    ['backup.sheet.likes', c.likes],
    ['backup.sheet.overflow', c.overflow],
  ];
  return (
    <ul className="small">
      {rows
        .filter(([, n]) => n > 0)
        .map(([key, n]) => (
          <li key={key}>{plural(t, key, n)}</li>
        ))}
    </ul>
  );
}

function PlaylistNames({ plan }: { plan: RestorePlan }) {
  const t = useT();
  if (plan.playlists.length === 0) return null;
  return (
    <>
      <p className="faint small">{t('backup.sheet.listsTitle')}</p>
      <ul className="small" style={{ listStyle: 'none', padding: 0 }}>
        {plan.playlists.map((p) => (
          <li key={p.name} className="row" style={{ gap: 8, alignItems: 'center' }}>
            <GeneratedArt seed={p.name} kind="playlist" size={28} /> {p.name}
          </li>
        ))}
      </ul>
    </>
  );
}

function LostSongs({ lost }: { lost: RestorePlan['lost'] }) {
  const t = useT();
  if (lost.length === 0) return null;
  return (
    <details className="small">
      <summary>{t('backup.sheet.lostTitle', { count: lost.length })}</summary>
      <p className="faint">{t('backup.sheet.lostWhy')}</p>
      <ul>
        {lost.map((s, i) => (
          <li key={`${s.title}|${s.artist}|${i}`}>
            {s.title} · {s.artist}
          </li>
        ))}
      </ul>
    </details>
  );
}

function Actions({ plan, onApply }: { plan: RestorePlan; onApply: (w: RestoreWhen) => void }) {
  const t = useT();
  const applying = useBackup((s) => s.applying);
  const toDownload = plan.counts.songsToDownload;
  if (toDownload > 0 && isNative) {
    return (
      <div className="row">
        <button className="btn primary" disabled={applying} onClick={() => onApply('now')}>
          {t('backup.sheet.now')}
        </button>
        <button className="btn" disabled={applying} onClick={() => onApply('later')}>
          {t('backup.sheet.later')}
        </button>
        <button className="btn" disabled={applying} onClick={() => onApply('wifi')}>
          {t('backup.sheet.wifi')}
        </button>
      </div>
    );
  }
  return (
    <>
      {toDownload > 0 && (
        <p className="faint small">{plural(t, 'backup.sheet.needsPhone', toDownload)}</p>
      )}
      <div className="row">
        <button className="btn primary" disabled={applying} onClick={() => onApply('later')}>
          {t('backup.sheet.restore')}
        </button>
      </div>
    </>
  );
}

export function RestoreSheet() {
  const t = useT();
  const preview = useBackup((s) => s.preview);
  if (!preview) return null;
  const close = () => useBackup.getState().closePreview();

  async function onApply(when: RestoreWhen) {
    const result = await useBackup.getState().apply(when);
    if (result) {
      toast(result.queued > 0 ? plural(t, 'backup.done.queued', result.queued) : t('backup.done'));
      return;
    }
    const { error } = useBackup.getState();
    if (error) toast(t(`backup.error.${error}`), 'error');
    useBackup.getState().clearError();
  }

  return (
    <Sheet onClose={close} label={t('backup.sheet.title')}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>{t('backup.sheet.title')}</h2>
        <HelpButton id="backup-restore" />
      </div>
      <p className="faint small">{t('backup.sheet.file', { name: preview.fileName })}</p>
      <Summary plan={preview.plan} />
      <PlaylistNames plan={preview.plan} />
      <LostSongs lost={preview.plan.lost} />
      <p className="small">{t('backup.sheet.nothingDeleted')}</p>
      <Actions plan={preview.plan} onApply={(w) => void onApply(w)} />
      <button className="btn small" onClick={close}>
        {t('backup.sheet.cancel')}
      </button>
    </Sheet>
  );
}
