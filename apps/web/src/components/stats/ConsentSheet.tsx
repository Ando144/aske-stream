import { PRIVACY_URL } from '../../config';
import { useT } from '../../i18n';
import { useStats } from '../../stores/stats';
import { Sheet } from '../Sheet';

function answer(accepted: boolean): void {
  const { consent, setEnabled, setExtra } = useStats.getState();
  if (consent === 'on') setExtra(accepted);
  else if (accepted) void setEnabled(true);
  // Someone already off has nothing to refuse, and must not lose a history they kept.
  else if (consent !== 'off') void setEnabled(false, { keepHistory: consent === 'legacy' });
}

function textKeys(consent: string) {
  if (consent === 'on') {
    return {
      title: 'stats.consent.extraTitle',
      body: 'stats.consent.extraBody',
      accept: 'stats.consent.extraAccept',
      decline: 'stats.consent.extraDecline',
    } as const;
  }
  return {
    title: 'stats.consent.title',
    body: consent === 'legacy' ? 'stats.consent.bodyLegacy' : 'stats.consent.body',
    accept: 'stats.consent.accept',
    decline: 'stats.consent.decline',
  } as const;
}

/**
 * The statistics question: the full one (Recap and anonymous sending) or, for someone who
 * already accepted, the one about the extended data. Closing it is not an answer.
 */
export function ConsentSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const keys = textKeys(useStats((s) => s.consent));
  const reply = (accepted: boolean) => {
    // Answer first, so whoever handles the close can tell an answer from a dismissal.
    answer(accepted);
    onClose();
  };
  return (
    <Sheet onClose={onClose} label={t(keys.title)}>
      <div className="sheet-body">
        <h2>{t(keys.title)}</h2>
        <p className="muted">{t(keys.body)}</p>
        <p>
          <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
            {t('stats.consent.privacy')}
          </a>
        </p>
        <div className="row wrap stats-consent-actions">
          <button className="btn primary" onClick={() => reply(true)}>
            {t(keys.accept)}
          </button>
          <button className="btn" onClick={() => reply(false)}>
            {t(keys.decline)}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
