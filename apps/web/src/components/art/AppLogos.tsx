// Approximations of third-party brand marks, shown only to signal compatibility,
// so they keep their own colors instead of the app palette.
import type { JSX } from 'react';

export function SpotifyLogo({ size }: { size: number }): JSX.Element {
  return (
    <svg role="img" aria-label="Spotify" width={size} height={size} viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="12" fill="#1ed760" />
      <g fill="none" stroke="#0b0b0b" strokeLinecap="round">
        <path d="M6 9c4-1.2 8.5-.8 12 1.2" strokeWidth="2" />
        <path d="M6.6 12.6c3.4-1 7-.6 10 1" strokeWidth="1.7" />
        <path d="M7.2 15.9c2.8-.7 5.600-.4 8 .9" strokeWidth="1.4" />
      </g>
    </svg>
  );
}

export function YtMusicLogo({ size }: { size: number }): JSX.Element {
  return (
    <svg role="img" aria-label="YouTube Music" width={size} height={size} viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="12" fill="#f03" />
      <circle cx="12" cy="12" r="6.6" fill="none" stroke="#fff" strokeWidth="1.2" />
      <path d="M10 8.6l5.4 3.400L10 15.400z" fill="#fff" />
    </svg>
  );
}

export function AppLogos({ size }: { size: number }): JSX.Element {
  return (
    <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}>
      <SpotifyLogo size={size} />
      <YtMusicLogo size={size} />
    </span>
  );
}
