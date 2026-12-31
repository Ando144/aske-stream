import { stationGenre } from '../../lib/stationArt';
import type { RadioItem } from '../../stores/player';
import { StationArt } from './StationArt';

export function StationCard({
  item,
  playing,
  onPlay,
}: {
  item: RadioItem;
  playing: boolean;
  onPlay: () => void;
}) {
  const genre = stationGenre(item.subtitle);
  return (
    <button
      className={`radio-card${playing ? ' playing' : ''}`}
      aria-current={playing || undefined}
      onClick={onPlay}
    >
      <StationArt name={item.name} favicon={item.favicon} className="radio-card-art" />
      <span className="radio-card-text">
        <span className="radio-card-name">{item.name}</span>
        {genre && <span className="radio-card-genre ellipsis">{genre}</span>}
      </span>
    </button>
  );
}
