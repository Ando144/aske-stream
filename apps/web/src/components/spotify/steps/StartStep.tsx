import type { ReactNode } from 'react';
import { ArrowLeft, ChevronRight, FileMusic, Link2 } from 'lucide-react';
import { useT, type MessageKey } from '../../../i18n';
import type { GuideTopic } from '../guide/SpotifyGuide';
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

interface StartStepProps {
  onLink(): void;
  onFile(): void;
  onGuide(topic: GuideTopic): void;
  onBack?(): void;
}

export function StartStep({ onLink, onFile, onGuide, onBack }: StartStepProps) {
  const t = useT();
  return (
    <StepFrame title="spStart.start.title" text="spStart.start.text" onBack={onBack}>
      <button type="button" className="sp-step-choice primary" onClick={onLink}>
        <Link2 size={26} aria-hidden />
        <span className="grow">{t('spStart.start.link')}</span>
        <ChevronRight size={20} aria-hidden />
      </button>
      <button type="button" className="sp-step-choice" onClick={onFile}>
        <FileMusic size={20} aria-hidden />
        <span className="grow">{t('spStart.start.file')}</span>
        <ChevronRight size={18} aria-hidden />
      </button>
      <button type="button" className="help-link sp-step-link" onClick={() => onGuide('copyLink')}>
        {t('spStart.start.howToCopy')}
      </button>
    </StepFrame>
  );
}
