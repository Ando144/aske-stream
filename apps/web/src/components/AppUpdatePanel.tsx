import {
  Download,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { RELEASES_URL } from '../config';
import { useT } from '../i18n';
import { formatBytes } from '../lib/format';
import { isNative } from '../native/platform';
import { useUpdater } from '../stores/updater';
import '../homeCards.css';

function Downloading({ progress }: { progress: number | null }) {
  const t = useT();
  return (
    <div className="update-box">
      <div className="meter" aria-hidden>
        <div className="auto" style={{ width: `${Math.round((progress ?? 0) * 100)}%` }} />
      </div>
      <span className="small muted">
        {t('update.downloading', {
          percent: progress === null ? '' : `${Math.round(progress * 100)} %`,
        })}
      </span>
    </div>
  );
}

/** What is left to do with the new version: install, wait, or give Android its permission. */
export function UpdateSteps() {
  const t = useT();
  const u = useUpdater();
  if (!u.latest) return null;

  if (u.status === 'downloading') return <Downloading progress={u.progress} />;
  if (u.status === 'needsPermission') {
    return (
      <div className="update-box">
        <p className="small" style={{ margin: 0 }}>
          <ShieldCheck size={16} color="var(--accent)" style={{ verticalAlign: -3 }} />{' '}
          {t('update.permissionText')}
        </p>
        <div className="row wrap">
          <button className="btn primary small" onClick={() => void u.openPermission()}>
            {t('update.permissionButton')}
          </button>
          <button className="btn small" onClick={() => void u.update()}>
            {t('update.retry')}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="update-box">
      <p className="small muted" style={{ margin: 0 }}>
        {t('update.explain', {
          size: u.latest.apkBytes ? formatBytes(u.latest.apkBytes) : '≈ 10 MB',
        })}
      </p>
      <button className="btn primary small" onClick={() => void u.update()}>
        <Download size={16} /> {t('update.install')}
      </button>
    </div>
  );
}

/**
 * Settings → App. In the Android app: version and in-app updates, explained
 * step by step. In a browser: where to get the Android app.
 */
export function AppUpdatePanel() {
  const t = useT();
  const u = useUpdater();

  if (!isNative) {
    return (
      <div className="panel">
        <div className="setting">
          <Smartphone size={20} className="muted" />
          <div className="grow">
            <div>{t('android.title')}</div>
            <div className="faint small">{t('android.text')}</div>
          </div>
        </div>
        <a
          href={RELEASES_URL}
          target="_blank"
          rel="noreferrer"
          className="btn small"
          style={{ marginTop: 12 }}
        >
          <ExternalLink size={16} /> {t('android.download')}
        </a>
      </div>
    );
  }

  const canCheck = ['idle', 'upToDate', 'unsupported', 'error', 'checking'].includes(u.status);
  const offersUpdate = !['upToDate', 'unsupported', 'checking'].includes(u.status);
  const busy = u.status === 'checking' || u.status === 'downloading';
  return (
    <div className="panel update-panel">
      <div className="setting">
        <Smartphone size={20} className="muted" />
        <div className="grow">
          <div>{t('update.version', { version: u.current })}</div>
          <div className="faint small">
            {u.status === 'upToDate' && t('update.upToDate')}
            {u.status === 'unsupported' &&
              t('update.needsAndroid', {
                version: u.latest?.version ?? '',
                min: u.android?.min ?? '',
                current: u.android?.current ?? '',
              })}
            {u.status === 'checking' && t('update.checking')}
            {u.status === 'error' && t('update.error', { error: u.error ?? '' })}
            {(u.status === 'idle' || u.status === 'error') && !u.latest && t('update.howItWorks')}
          </div>
        </div>
        {canCheck && (
          <button className="btn small" disabled={busy} onClick={() => void u.check(true)}>
            {u.status === 'checking' ? (
              <LoaderCircle size={16} className="spin" />
            ) : (
              <RefreshCw size={16} />
            )}
            {t('update.check')}
          </button>
        )}
      </div>

      {u.latest && offersUpdate && (
        <div className="update-box">
          <strong>{t('update.available', { version: u.latest.version })}</strong>
          {u.latest.notes && (
            <details>
              <summary className="small">{t('update.whatsNew')}</summary>
              <p className="small muted update-notes">{u.latest.notes}</p>
            </details>
          )}
          <UpdateSteps />
        </div>
      )}
    </div>
  );
}
