import { Sparkles } from 'lucide-react';
import { useT } from '../../i18n';
import type { LocalTrack } from '../../storage/types';
import { usePlayer } from '../../stores/player';
import { Cover } from '../Cover';
import { LikeButton } from '../player/MiniPlayer';

/** One song of a mix. New ones carry a spark and "Save to my music" instead of the heart. */
export function MixRow({
  track,
  isNew,
  onPlay,
}: {
  track: LocalTrack;
  isNew: boolean;
  onPlay: () => void;
}) {
  const t = useT();
  const current = usePlayer((s) => s.currentId === track.id);
  const label = [t('common.play'), track.title, isNew ? `(${t('similar.sparkLabel')})` : '']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={`track${current ? ' current' : ''}`} role="listitem">
      <div className="track-inner">
        <button
          className="track-main"
          onClick={onPlay}
          aria-label={label}
          aria-current={current || undefined}
        >
          <Cover trackId={track.id} hasCover={track.hasCover} />
          <div className="track-text">
            <div className="track-title">
              {isNew && (
                <Sparkles
                  size={13}
                  className="queue-spark"
                  role="img"
                  aria-label={t('similar.sparkLabel')}
                />
              )}
              {track.title}
            </div>
            <div className="track-sub">
              <span>{track.artist || t('library.unknownArtist')}</span>
            </div>
          </div>
        </button>
        <LikeButton trackId={track.id} liked={track.likedAt !== null} size={18} />
      </div>
    </div>
  );
}
