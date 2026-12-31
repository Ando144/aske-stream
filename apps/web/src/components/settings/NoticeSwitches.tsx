import { useEffect, useState } from 'react';
import { useT, type MessageKey } from '../../i18n';
import { isNative } from '../../native/platform';
import { useNotices } from '../../stores/notices';
import { recapVisible, useStats } from '../../stores/stats';
import '../../homeCards.css';

/** Android does not let the app notify: say so and offer to fix it. */
function MissingPermission() {
  const t = useT();
  const [refused, setRefused] = useState(false);

  async function allow() {
    await useNotices.getState().askPermission();
    setRefused(!useNotices.getState().granted);
  }

  return (
    <div className="setting">
      <div className="grow faint small" role="status">
        {t(refused ? 'notices.permissionHelp' : 'notices.permissionMissing')}
      </div>
      <button className="btn small" onClick={() => void allow()}>
        {t('notices.permissionButton')}
      </button>
    </div>
  );
}

interface SwitchProps {
  id: string;
  label: MessageKey;
  hint: MessageKey;
  checked: boolean;
  onChange: (on: boolean) => void;
}

function Switch({ id, label, hint, checked, onChange }: SwitchProps) {
  const t = useT();
  return (
    <div className="setting">
      <label className="grow" htmlFor={id}>
        <div>{t(label)}</div>
        <div className="faint small">{t(hint)}</div>
      </label>
      <span className="toggle">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span />
      </span>
    </div>
  );
}

/** The notification switch of a Settings category: new versions (App) or the Recap. */
export function NoticeSwitches({ kind }: { kind: 'updates' | 'recaps' }) {
  const t = useT();
  const { updates, recaps, granted, setUpdates, setRecaps } = useNotices();
  const recapOn = useStats((s) => recapVisible(s.consent));

  useEffect(() => {
    const refresh = () => void useNotices.getState().refreshGranted();
    refresh();
    // The permission can change in the phone's settings while the app waits behind.
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  if (kind === 'updates' && !isNative) return null;
  const notifies = kind === 'updates' ? updates : recaps && recapOn;
  return (
    <div className="page notice-switches">
      <h2 className="section-title">{t('notices.title')}</h2>
      <div className="panel">
        {kind === 'updates' ? (
          <Switch
            id="notice-updates"
            label="notices.updateSwitch"
            hint="notices.updateSwitchHint"
            checked={updates}
            onChange={setUpdates}
          />
        ) : (
          <Switch
            id="notice-recap"
            label="notices.recapSwitch"
            hint={isNative ? 'notices.recapHintApp' : 'notices.recapHintWeb'}
            checked={recaps}
            onChange={setRecaps}
          />
        )}
        {isNative && notifies && granted === false && <MissingPermission />}
      </div>
    </div>
  );
}
