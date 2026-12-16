import { LoaderCircle, QrCode } from 'lucide-react';
import type { ReactNode } from 'react';
import { RELEASES_URL } from '../../../config';
import { hubAvailable } from '../../../hub/client';
import { useT, type MessageKey } from '../../../i18n';
import type { ReadPlaylist } from '../../../spotify/source';
import { useParcel, type SpotifySendProblem } from '../../../stores/parcel';
import { HelpButton } from '../../HelpSheet';
import { StepFrame } from '../steps/StartStep';

const PROBLEM_TEXT: Record<SpotifySendProblem, MessageKey> = {
  too_big: 'spSend.err.tooBig',
  not_ready: 'spSend.err.notReady',
  other: 'spSend.err.other',
};

interface SendToPhoneStepProps {
  items: readonly ReadPlaylist[];
  onBack(): void;
}

/** Web only: explains how the phone takes over and creates the code it has to scan. */
export function SendToPhoneStep({ items, onBack }: SendToPhoneStepProps) {
  const t = useT();
  const storedProblem = useParcel((s) => s.spotifyProblem);
  const problem = hubAvailable() ? storedProblem : 'not_ready';
  return (
    <StepFrame title="spSend.title" text="spSend.text" onBack={onBack}>
      <Instructions />
      {problem && <Problem problem={problem} />}
      {hubAvailable() && <CreateButton items={items} />}
    </StepFrame>
  );
}

function Instruction({
  n,
  title,
  text,
  children,
}: {
  n: number;
  title: MessageKey;
  text: MessageKey;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <li className="sp-step-error">
      <strong>
        {n}. {t(title)}
      </strong>
      <p className="muted small">{t(text)}</p>
      {children}
    </li>
  );
}

function Instructions() {
  const t = useT();
  return (
    <ol className="sp-step-list" style={{ gap: 10 }}>
      <Instruction n={1} title="spSend.step1.title" text="spSend.step1.text">
        <a className="btn small" href={RELEASES_URL} target="_blank" rel="noreferrer">
          {t('spSend.step1.button')}
        </a>
      </Instruction>
      <Instruction n={2} title="spSend.step2.title" text="spSend.step2.text" />
      <Instruction n={3} title="spSend.step3.title" text="spSend.step3.text" />
    </ol>
  );
}

function Problem({ problem }: { problem: SpotifySendProblem }) {
  const t = useT();
  return (
    <div className="sp-step-aside" role="alert">
      <strong>{t('spSend.problem.title')}</strong>
      <p>{t(PROBLEM_TEXT[problem])}</p>
      <p className="muted small">{t('spSend.file.text')}</p>
      <HelpButton id="spotify-exportify" label={t('spSend.file.button')} />
    </div>
  );
}

function CreateButton({ items }: { items: readonly ReadPlaylist[] }) {
  const t = useT();
  const busy = useParcel((s) => s.busy);
  return (
    <button
      type="button"
      className="btn primary sp-step-main sp-step-big"
      disabled={busy || items.length === 0}
      onClick={() => void useParcel.getState().sendSpotify(items.map((i) => i.playlist))}
    >
      {busy ? (
        <LoaderCircle size={22} className="spin" aria-hidden />
      ) : (
        <QrCode size={22} aria-hidden />
      )}
      {t(busy ? 'spSend.creating' : 'spSend.create')}
    </button>
  );
}
