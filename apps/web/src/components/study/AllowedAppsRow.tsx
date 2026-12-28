import { useEffect, useState } from 'react';
import { useT } from '../../i18n';
import { StudyGuard } from '../../native/studyGuard';
import { useStudy } from '../../stores/study';
import { toast } from '../../stores/ui';
import type { AllowedApp } from '../../study/lock';

/** Icons by app id; an app without one is drawn with its initial. */
function useIcons(apps: AllowedApp[]): Record<string, string> {
  const [icons, setIcons] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    StudyGuard.listApps({ ids: apps.map((app) => app.id) })
      .then((result) => {
        if (alive) setIcons(Object.fromEntries(result.apps.map((app) => [app.id, app.icon])));
      })
      .catch((e) => console.error('could not read the app icons', e));
    return () => {
      alive = false;
    };
  }, [apps]);
  return icons;
}

/** The apps that may be opened during the session. */
export function AllowedAppsRow() {
  const t = useT();
  const apps = useStudy((s) => s.allowedApps);
  const icons = useIcons(apps);
  if (apps.length === 0) return null;
  const open = ({ id, label }: AllowedApp) => {
    StudyGuard.openApp({ id }).catch((e) => {
      console.error('could not open the app', e);
      toast(t('study.apps.errOpen', { app: label }));
    });
  };
  return (
    <ul className="study-allowed" aria-label={t('study.apps')}>
      {apps.map((app) => (
        <li key={app.id}>
          <button
            type="button"
            className="study-allowed-app"
            aria-label={t('study.apps.open', { app: app.label })}
            onClick={() => open(app)}
          >
            <span className="study-allowed-icon" aria-hidden="true">
              {icons[app.id] ? (
                <img src={icons[app.id]} alt="" />
              ) : (
                Array.from(app.label)[0]?.toUpperCase()
              )}
            </span>
            <span className="study-allowed-name ellipsis">{app.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
