import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useT, type MessageKey } from '../../../i18n';
import '../../../spotifySteps.css';

/** Common frame of the entry steps: back button, one question, its answer. */
export function StepFrame({
  title,
  text,
  onBack,
  children,
}: {
  title: MessageKey;
  text: MessageKey;
  onBack?: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <section className="sp-step">
      {onBack && (
        <button type="button" className="btn sp-step-back" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden /> {t('spStart.back')}
        </button>
      )}
      <h2>{t(title)}</h2>
      <p className="muted">{t(text)}</p>
      {children}
    </section>
  );
}
