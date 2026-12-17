import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useT } from '../i18n';
import { isOldAddress, NEW_WEB_URL } from '../lib/movedAddress';
import { loadValue, savePref } from '../lib/storage';
import '../moved.css';

const DISMISSED_KEY = 'moved-notice-dismissed';

function useShowNotice(): [boolean, () => void] {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (loadValue(DISMISSED_KEY, false)) return;
    let cancelled = false;
    isOldAddress(location.hostname)
      .then((old) => {
        if (!cancelled) setShow(old);
      })
      .catch((err: unknown) => console.warn('Could not check the web address', err));
    return () => {
      cancelled = true;
    };
  }, []);
  const dismiss = () => {
    savePref(DISMISSED_KEY, true);
    setShow(false);
  };
  return [show, dismiss];
}

/** Shown only on the web app's previous public address. */
export function MovedBanner() {
  const t = useT();
  const [show, dismiss] = useShowNotice();
  if (!show) return null;
  return (
    <div className="moved-banner" role="status">
      <div className="grow">
        <div>{t('moved.title')}</div>
        <div className="small muted">{t('moved.text')}</div>
        <a className="btn small primary" href={NEW_WEB_URL}>
          {t('moved.open')}
        </a>
      </div>
      <button className="icon-btn" aria-label={t('moved.dismiss')} onClick={dismiss}>
        <X size={18} />
      </button>
    </div>
  );
}
