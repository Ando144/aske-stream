import { CircleAlert } from 'lucide-react';
import { useT } from '../../i18n';
import { useDownloads } from '../../stores/downloads';
import { HelpButton } from '../HelpSheet';

/** Tells that downloads wait for a fix after YouTube changed, and lets the user retry now. */
export function YoutubeBrokenNotice() {
  const t = useT();
  const recovering = useDownloads((s) => s.engineRecovering);
  const broken = useDownloads((s) => s.youtubeBroken);
  if (recovering) {
    return (
      <div className="banner dlh-engine" role="status">
        <CircleAlert size={20} aria-hidden />
        <div className="grow small">{t('ytEngine.recovering')}</div>
      </div>
    );
  }
  if (!broken) return null;
  return (
    <div className="banner dlh-engine" role="alert">
      <CircleAlert size={20} aria-hidden />
      <div className="grow small">
        {t('ytEngine.parked')} <HelpButton id="youtube-changed" />
      </div>
      <button
        type="button"
        className="btn small"
        onClick={() => void useDownloads.getState().tryEngineNow()}
      >
        {t('ytEngine.tryNow')}
      </button>
    </div>
  );
}
