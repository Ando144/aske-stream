import { RadioTower, X } from 'lucide-react';
import { useT, type MessageKey } from '../../i18n';
import { usePlayer } from '../../stores/player';
import { useRadioLive, type RadioFault } from '../../stores/radioLive';
import '../../radioLive.css';

const CAUSES: Record<RadioFault, MessageKey> = {
  offline: 'radio.offline',
  interrupted: 'radioLive.interrupted',
  unreachable: 'radio.streamError',
  httpOnly: 'radio.httpOnly',
};

/** Why the live station stopped, with a way to try again. Stays until the user acts. */
export function RadioFaultBanner() {
  const t = useT();
  const station = usePlayer((s) => (s.mode === 'radio' ? s.station : null));
  const key = useRadioLive((s) => s.key);
  const fault = useRadioLive((s) => (s.status === 'failed' ? s.fault : null));
  if (!station || station.key !== key || !fault) return null;
  return (
    <div className="radio-fault" role="alert" aria-label={t('radioLive.title')}>
      <RadioTower size={20} aria-hidden="true" />
      <div className="radio-fault-text">
        <strong>{station.name}</strong>
        <span>{t(CAUSES[fault])}</span>
        <button className="btn primary small" onClick={() => usePlayer.getState().resume()}>
          {t('radioLive.retry')}
        </button>
      </div>
      <button
        className="icon-btn"
        aria-label={t('radioLive.close')}
        onClick={() => useRadioLive.setState({ status: 'ok', fault: null })}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
