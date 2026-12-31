import { useState } from 'react';
import { stationColor, stationInitials } from '../../lib/stationArt';
import '../../radioHome.css';

/** The station logo or, without one or if it fails, its initials. Sized by `className`. */
export function StationArt({
  name,
  favicon,
  className,
  size,
}: {
  name: string;
  favicon: string;
  className: string;
  size?: number;
}) {
  const [failed, setFailed] = useState('');
  const showImg = favicon !== '' && failed !== favicon;
  const box = size ? { width: size, height: size } : undefined;
  return (
    <div
      className={`${className} station-art`}
      style={{ ...box, ...(!showImg && stationColor(name)) }}
      aria-hidden
    >
      {showImg ? (
        <img src={favicon} alt="" loading="lazy" onError={() => setFailed(favicon)} />
      ) : (
        <span className="station-initials">{stationInitials(name)}</span>
      )}
    </div>
  );
}
