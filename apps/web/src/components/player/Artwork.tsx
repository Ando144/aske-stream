import { Music } from 'lucide-react';
import { Cover } from '../Cover';
import { StationArt } from '../radio/StationArt';
import type { PlayingInfo } from './usePlayingInfo';

export function Artwork({
  info,
  size,
  className,
}: {
  info: PlayingInfo;
  size: number;
  className?: string;
}) {
  const style = size ? { width: size, height: size } : undefined;
  const iconSize = size ? Math.round(size * 0.42) : 64;
  if (info.kind === 'radio') {
    return (
      <StationArt
        name={info.title}
        favicon={info.favicon}
        className={className ?? 'station-logo'}
        size={size}
      />
    );
  }
  if (info.kind === 'track') {
    return (
      <Cover
        trackId={info.trackId}
        hasCover={info.hasCover}
        size={size}
        className={className ?? 'cover'}
      />
    );
  }
  return (
    <div className={className ?? 'cover'} style={style}>
      <Music size={iconSize} />
    </div>
  );
}
