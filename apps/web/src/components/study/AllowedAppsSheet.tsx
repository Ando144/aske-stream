import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useT } from '../../i18n';
import { StudyGuard, type InstalledApp } from '../../native/studyGuard';
import { useStudy } from '../../stores/study';
import { filterApps, pruneAllowed, sortApps, toggleApp } from '../../study/appList';
import { SetupSheet } from './SetupRow';

type Loading = { apps: InstalledApp[] | null; failed: boolean };

/** The installed apps, the chosen ones first as they were when the sheet opened. */
function useInstalledApps() {
  const [state, setState] = useState<Loading>({ apps: null, failed: false });
  const load = useCallback(async () => {
    setState({ apps: null, failed: false });
    try {
      const { apps } = await StudyGuard.listApps();
      const { allowedApps, setAllowedApps } = useStudy.getState();
      const kept = pruneAllowed(allowedApps, apps);
      if (kept !== allowedApps) setAllowedApps(kept);
      const chosen = kept.map((app) => app.id);
      setState({ apps: sortApps(apps, chosen), failed: false });
    } catch (e) {
      console.error('could not list the apps', e);
      setState({ apps: null, failed: true });
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { ...state, reload: () => void load() };
}

function AppOption({ app }: { app: InstalledApp }) {
  const checked = useStudy((s) => s.allowedApps.some((a) => a.id === app.id));
  const toggle = () => {
    const { allowedApps, setAllowedApps } = useStudy.getState();
    setAllowedApps(toggleApp(allowedApps, app));
  };
  return (
    <li>
      <label className="study-choose">
        {app.icon ? (
          <img src={app.icon} alt="" width={32} height={32} />
        ) : (
          <span className="study-choose-initial" aria-hidden="true">
            {app.label.charAt(0)}
          </span>
        )}
        <span className="grow ellipsis">{app.label}</span>
        <input type="checkbox" checked={checked} onChange={toggle} />
      </label>
    </li>
  );
}

function AppList() {
  const t = useT();
  const { apps, failed, reload } = useInstalledApps();
  const [query, setQuery] = useState('');
  if (failed) {
    return (
      <div className="study-choose-state" role="alert">
        <p>{t('study.apps.err')}</p>
        <button type="button" className="btn" onClick={reload}>
          {t('common.retry')}
        </button>
      </div>
    );
  }
  if (!apps) {
    return (
      <p className="study-choose-state muted" role="status">
        {t('common.loading')}
      </p>
    );
  }
  const shown = filterApps(apps, query);
  return (
    <>
      <div className="search">
        <Search size={18} aria-hidden />
        <input
          className="input"
          type="search"
          value={query}
          placeholder={t('study.apps.search')}
          aria-label={t('study.apps.search')}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {shown.length === 0 && (
        <p className="study-choose-state muted" role="status">
          {t('study.apps.empty')}
        </p>
      )}
      <ul className="study-choose-list">
        {shown.map((app) => (
          <AppOption key={app.id} app={app} />
        ))}
      </ul>
    </>
  );
}

export function AllowedAppsSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const count = useStudy((s) => s.allowedApps.length);
  return (
    <SetupSheet title={t('study.apps')} onClose={onClose}>
      <p className="muted">{t('study.apps.intro')}</p>
      <p className="small muted">{t('study.apps.private')}</p>
      <AppList />
      <div className="study-sheet-footer">
        <button
          type="button"
          className="btn"
          disabled={count === 0}
          onClick={() => useStudy.getState().setAllowedApps([])}
        >
          {t('study.apps.clear')}
        </button>
        <button type="button" className="btn primary" onClick={onClose}>
          {t('playlists.reorderDone')}
        </button>
      </div>
    </SetupSheet>
  );
}
