import type { RadioItem } from '../../stores/player';
import { StationArt } from './StationArt';

export function StationCircle({
  item,
  playing,
  onPlay,
}: {
  item: RadioItem;
  playing: boolean;
  onPlay: () => void;
}) {
  return (
    <button
      className={`radio-circle${playing ? ' playing' : ''}`}
      aria-current={playing || undefined}
      onClick={onPlay}
    >
      <StationArt name={item.name} favicon={item.favicon} className="radio-circle-art" />
      <span className="radio-circle-name">{item.name}</span>
    </button>
  );
}
