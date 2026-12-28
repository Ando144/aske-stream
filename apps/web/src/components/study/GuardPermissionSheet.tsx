import { Check } from 'lucide-react';
import { useT, type MessageKey } from '../../i18n';
import { SetupSheet } from './SetupRow';
import { allGranted, useGuardPermissions, type PermissionScreen } from './useGuardPermissions';

const BLOCKED_STEPS = [
  'study.perm.step1',
  'study.perm.step2',
  'study.perm.step3',
  'study.perm.step4',
] as const;

interface StepProps {
  name: MessageKey;
  hint: MessageKey;
  granted: boolean;
  onGive: () => void;
}

function PermissionStep({ name, hint, granted, onGive }: StepProps) {
  const t = useT();
  return (
    <li className="study-perm">
      <strong>{t(name)}</strong>
      <span className="small muted">{t(hint)}</span>
      {granted ? (
        <span className="study-perm-given" role="status">
          <Check size={18} aria-hidden /> {t('study.perm.given')}
        </span>
      ) : (
        <button type="button" className="btn primary" onClick={onGive}>
          {t('study.perm.give')}
        </button>
      )}
    </li>
  );
}

/** How to get past Android's "restricted setting" for apps installed from an APK. */
function BlockedHelp({ open, onAppInfo }: { open: boolean; onAppInfo: () => void }) {
  const t = useT();
  return (
    <details className="study-blocked" open={open}>
      <summary>{t('study.perm.blocked')}</summary>
      <ol>
        {BLOCKED_STEPS.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ol>
      <button type="button" className="btn" onClick={onAppInfo}>
        {t('study.perm.appInfo')}
      </button>
    </details>
  );
}

interface Props {
  onClose: () => void;
  /** 'pin' starts without the allowed apps, keeping the list. */
  onStart: (lock?: 'pin') => void;
}

export function GuardPermissionSheet({ onClose, onStart }: Props) {
  const t = useT();
  const { permissions, needsOverlay, cameBackWithout, open } = useGuardPermissions();
  const ready = permissions !== null && allGranted(permissions);
  const give = (which: PermissionScreen) => () => void open(which);

  return (
    <SetupSheet title={t(ready ? 'study.perm.ready' : 'study.perm.title')} onClose={onClose}>
      {permissions === null ? (
        <p className="muted">{t('common.loading')}</p>
      ) : (
        <>
          <p className="muted">{t('study.perm.intro')}</p>
          <ul className="study-perms">
            <PermissionStep
              name="study.perm.usage"
              hint="study.perm.usageHint"
              granted={permissions.usage}
              onGive={give('usage')}
            />
            {needsOverlay && (
              <PermissionStep
                name="study.perm.overlay"
                hint="study.perm.overlayHint"
                granted={permissions.overlay}
                onGive={give('overlay')}
              />
            )}
          </ul>
          {ready ? (
            <button type="button" className="btn primary study-big" onClick={() => onStart()}>
              {t('study.start')}
            </button>
          ) : (
            <>
              <BlockedHelp open={cameBackWithout} onAppInfo={give('appInfo')} />
              <button type="button" className="btn" onClick={() => onStart('pin')}>
                {t('study.perm.withoutApps')}
              </button>
            </>
          )}
        </>
      )}
    </SetupSheet>
  );
}
