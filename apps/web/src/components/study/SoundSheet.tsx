import { useT } from '../../i18n';
import { usePlayer } from '../../stores/player';
import { useStudy } from '../../stores/study';
import type { StudySource } from '../../study/session';
import { Sheet } from '../Sheet';
import { AmbientMixer } from './AmbientMixer';
import { SourcePicker } from './SourcePicker';

function Volume() {
  const t = useT();
  const volume = usePlayer((s) => s.volume);
  return (
    <label className="study-slider">
      <span>{t('study.volume')}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(volume * 100)}
        aria-label={t('study.volume')}
        onChange={(e) => usePlayer.getState().setVolume(Number(e.target.value) / 100)}
      />
    </label>
  );
}

/** Volume, what music plays and the background sounds. */
export function SoundSheet({ source, onClose }: { source: StudySource; onClose: () => void }) {
  const t = useT();
  return (
    <Sheet onClose={onClose} label={t('study.sound')}>
      <div className="sheet-body study-panel">
        <h2>{t('study.sound')}</h2>
        <Volume />
        <h3>{t('study.source')}</h3>
        <SourcePicker value={source} onChange={(next) => useStudy.getState().changeSource(next)} />
        <AmbientMixer />
        <button className="btn primary study-big" onClick={onClose}>
          {t('playlists.reorderDone')}
        </button>
      </div>
    </Sheet>
  );
}
