import { PRIVACY_URL } from '../../config';
import { useT } from '../../i18n';
import { useSimilar } from '../../stores/similar';
import { useTaste } from '../../stores/taste';
import { Sheet } from '../Sheet';

/**
 * Asks once whether the app may learn from what is listened to. Similar songs are turned on
 * whatever happens; closing the sheet is not an answer, so it will be asked again.
 */
export function TasteConsentSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const close = () => {
    onClose();
    void useSimilar.getState().shuffleIn();
  };
  const reply = (accepted: boolean) => {
    // The answer is stored at once, so the search that follows already sees it.
    void useTaste.getState().setEnabled(accepted);
    close();
  };
  return (
    <Sheet onClose={close} label={t('taste.ask.title')}>
      <div className="sheet-body">
        <h2>{t('taste.ask.title')}</h2>
        <p className="muted">{t('taste.ask.body')}</p>
        <p>
          <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
            {t('stats.consent.privacy')}
          </a>
        </p>
        <div className="row wrap stats-consent-actions">
          <button className="btn primary" onClick={() => reply(true)}>
            {t('taste.ask.yes')}
          </button>
          <button className="btn" onClick={() => reply(false)}>
            {t('taste.ask.no')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
