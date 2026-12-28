import { SkipForward } from 'lucide-react';
import { useT } from '../../i18n';
import { usePlayer } from '../../stores/player';
import { Artwork } from '../player/Artwork';
import { PlayPauseButton } from '../player/Controls';
import { usePlayingInfo } from '../player/usePlayingInfo';

/** The song that is playing, with pause and next. */
export function StudySong() {
  const t = useT();
  const info = usePlayingInfo();
  if (info.kind === 'none') return null;
  return (
    <div className="study-song">
      <Artwork info={info} size={52} />
      <div className="study-song-text">
        <p className="study-song-title ellipsis">{info.title}</p>
        <p className="small muted ellipsis">{info.subtitle}</p>
      </div>
      <PlayPauseButton className="play-fab study-song-play" />
      <button
        type="button"
        className="icon-btn study-song-next"
        aria-label={t('player.next')}
        onClick={() => usePlayer.getState().next()}
      >
        <SkipForward size={24} aria-hidden />
      </button>
    </div>
  );
}
