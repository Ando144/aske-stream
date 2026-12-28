import { useState } from 'react';
import { useT } from '../../i18n';
import { StudyLock } from '../../native/studyLock';
import { useStudy } from '../../stores/study';
import type { LockMode } from '../../study/session';
import { Sheet } from '../Sheet';

function LockSheet({ title, onClose }: { title: string; onClose: () => void }) {
  const t = useT();
  const pin = () => {
    onClose();
    void useStudy.getState().repin();
  };
  const openSettings = () =>
    StudyLock.openPinSettings().catch((e) => console.error('could not open the settings', e));
  return (
    <Sheet onClose={onClose} label={title}>
      <div className="sheet-body study-panel">
        <h2>{title}</h2>
        <p>{t('study.notPinned')}</p>
        <p className="small muted">{t('study.pinSettingsHint')}</p>
        <button className="btn primary study-big" onClick={pin}>
          {t('study.pinAgain')}
        </button>
        <button className="btn study-big" onClick={openSettings}>
          {t('study.pinSettings')}
        </button>
      </div>
    </Sheet>
  );
}

function LockWarning({ mode }: { mode: LockMode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const title = t(mode === 'guard' ? 'study.guard.off' : 'study.lock.off');
  return (
    <>
      <div className="banner study-warning">
        <p>{title}</p>
        <button type="button" className="btn small" onClick={() => setOpen(true)}>
          {t('study.lock.fix')}
        </button>
      </div>
      {open && <LockSheet title={title} onClose={() => setOpen(false)} />}
    </>
  );
}

/** A slot of fixed height, empty or not, so a notice never moves the rest of the screen. */
export function LockNotice({ mode }: { mode: LockMode }) {
  const t = useT();
  const off = useStudy((s) => s.lock === 'off');
  const fellBack = useStudy((s) => s.fellBack);
  return (
    <div className="study-notice" role="status">
      {off ? (
        <LockWarning mode={mode} />
      ) : (
        fellBack && (
          <div className="banner study-warning">
            <p>{t('study.fellBack')}</p>
          </div>
        )
      )}
    </div>
  );
}
