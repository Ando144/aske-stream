import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useT } from '../../i18n';
import { useBackup } from '../../stores/backup';
import { Sheet } from '../Sheet';
import {
  ChooseStep,
  ListsNewStep,
  ListsOldStep,
  RoleStep,
  SyncNewStep,
  SyncOldStep,
  type Context,
  type Way,
} from './OtherDeviceSteps';
import { OTHER_DEVICE_RESUME_KEY, type OtherDeviceStep } from './resume';

export { OTHER_DEVICE_RESUME_KEY };
export type { OtherDeviceStep };

interface Props {
  open: boolean;
  onClose: () => void;
  context: Context;
  initialStep?: OtherDeviceStep;
}

function stepFor(way: Way, role: 'old' | 'new'): OtherDeviceStep {
  return `${way}${role === 'old' ? 'Old' : 'New'}` as OtherDeviceStep;
}

export function OtherDeviceSheet({ open, onClose, context, initialStep }: Props) {
  const t = useT();
  const [step, setStep] = useState<OtherDeviceStep>(initialStep ?? 'choose');
  const [way, setWay] = useState<Way>('sync');
  const hasPreview = useBackup((s) => s.preview !== null);
  // The restore sheet is mounted once in the app shell; this one must not stay underneath it.
  useEffect(() => {
    if (open && hasPreview) onClose();
  }, [open, hasPreview, onClose]);
  if (!open) return null;

  const pickWay = (picked: Way) => {
    setWay(picked);
    // In the first screen this device is necessarily the new one.
    setStep(context === 'setup' ? stepFor(picked, 'new') : 'role');
  };
  const canGoBack = step !== 'choose' && (initialStep === undefined || step !== initialStep);

  return (
    <Sheet onClose={onClose} label={t('otherDevice.title')}>
      <header className="row">
        {canGoBack && (
          <button
            type="button"
            className="btn"
            aria-label={t('otherDevice.back')}
            onClick={() => setStep(step === 'role' || context === 'setup' ? 'choose' : 'role')}
          >
            <ArrowLeft size={16} />
          </button>
        )}
        <h2 className="grow">{t('otherDevice.title')}</h2>
      </header>
      {step === 'choose' && <ChooseStep onPick={pickWay} />}
      {step === 'role' && <RoleStep onPick={(role) => setStep(stepFor(way, role))} />}
      {step === 'syncOld' && <SyncOldStep onClose={onClose} />}
      {step === 'syncNew' && <SyncNewStep context={context} onClose={onClose} />}
      {step === 'listsOld' && <ListsOldStep />}
      {step === 'listsNew' && <ListsNewStep context={context} onClose={onClose} />}
    </Sheet>
  );
}
