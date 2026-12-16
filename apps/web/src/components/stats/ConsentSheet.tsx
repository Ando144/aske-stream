import { useT } from '../../i18n';
import { useStats } from '../../stores/stats';
import { HelpButton } from '../HelpSheet';
import { Sheet } from '../Sheet';

function answer(accepted: boolean): void {
  const { consent, setEnabled } = useStats.getState();
  if (accepted) void setEnabled(true);
  // Someone already off has nothing to refuse, and must not lose a history they kept.
  else if (consent !== 'off') void setEnabled(false, { keepHistory: consent === 'legacy' });
}

/**
 * The only question about statistics: it turns on the Recap and the anonymous sending together.
 * Closing it without pressing a button is not an answer.
 */
export function ConsentSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const legacy = useStats((s) => s.consent === 'legacy');
  const reply = (accepted: boolean) => {
    onClose();
    answer(accepted);
  };
  return (
    <Sheet onClose={onClose} label={t('stats.consent.title')}>
      <div className="sheet-body">
        <h2>{t('stats.consent.title')}</h2>
        <p className="muted">{t('stats.consent.intro')}</p>
        <p className="muted">{t('stats.consent.sent')}</p>
        <p className="muted">{t('stats.consent.never')}</p>
        <p className="muted">{t(legacy ? 'stats.consent.legacy' : 'stats.consent.control')}</p>
        <HelpButton id="listening-stats" />
        <div className="row wrap stats-consent-actions">
          <button className="btn primary" onClick={() => reply(true)}>
            {t('stats.consent.accept')}
          </button>
          <button className="btn" onClick={() => reply(false)}>
            {t('stats.consent.decline')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
