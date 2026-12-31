import type { ReactNode } from 'react';
import { useT } from '../../i18n';
import type { RadioItem } from '../../stores/player';
import { StationArt } from './StationArt';

/** A station in a list; `children` are its buttons (heart, edit, delete). */
export function StationRow({
  item,
  playing,
  onPlay,
  children,
}: {
  item: RadioItem;
  playing: boolean;
  onPlay: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className={`radio-row${playing ? ' playing' : ''}`}>
      <button className="radio-row-play" aria-current={playing || undefined} onClick={onPlay}>
        <StationArt name={item.name} favicon={item.favicon} className="radio-row-art" />
        <span className="radio-card-text">
          <span className="radio-row-name">{item.name}</span>
          <span className="radio-card-genre ellipsis">
            {playing ? t('radioHome.playing') : item.subtitle}
          </span>
        </span>
      </button>
      {children}
    </div>
  );
}
