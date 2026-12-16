import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useT } from '../../i18n';
import { HelpButton } from '../HelpSheet';

interface WizardProps {
  /** Without step and total no counter is shown. */
  step?: number;
  total?: number;
  /** Only for screens without a back button of their own, so there is never more than one. */
  onBack?: () => void;
  children: ReactNode;
}

export function Wizard({ step, total, onBack, children }: WizardProps) {
  const t = useT();
  return (
    <div className="page">
      <header className="page-header">
        <h1>{t('spView.title')}</h1>
        <HelpButton id="spotify-import" label={t('spView.help')} />
      </header>
      <div className="row" style={{ marginBottom: 16, minHeight: 40 }}>
        {onBack && (
          <button type="button" className="btn" onClick={onBack}>
            <ArrowLeft size={18} aria-hidden /> {t('spView.back')}
          </button>
        )}
        {step !== undefined && total !== undefined && (
          <span className="muted small">{t('spView.step', { n: step, total })}</span>
        )}
      </div>
      {children}
    </div>
  );
}
