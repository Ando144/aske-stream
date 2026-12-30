import { useState } from 'react';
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
  // The source of the session is already on: the hint is only for one picked just now.
  const [picked, setPicked] = useState(false);
  const pick = (next: StudySource) => {
    setPicked(true);
    useStudy.getState().changeSource(next);
  };
  return (
    <Sheet onClose={onClose} label={t('study.sound')}>
      <div className="sheet-body study-panel">
        <h2>{t('study.sound')}</h2>
        <Volume />
        <h3>{t('study.source')}</h3>
        <SourcePicker
          value={source}
          onChange={pick}
          keepAvailable={source.kind === 'keep'}
          showAfterHint={picked}
        />
        <AmbientMixer />
        <button className="btn primary study-big" onClick={onClose}>
          {t('playlists.reorderDone')}
        </button>
      </div>
    </Sheet>
  );
}
