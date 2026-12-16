import { parseSharedText, type SharedLink } from './sharedLink';

export type PastedRoute =
  | { to: 'share'; text: string } // hand to useShareIn.receive(text)
  | { to: 'search'; url: string } // web only
  | { to: 'invalid' };

function isSpotify(link: SharedLink): boolean {
  return link.kind === 'spotify' || (link.kind === 'blocked' && link.reason === 'spotifyOther');
}

/** YouTube links can only be downloaded on the phone, so the web searches them instead. */
export function routePastedText(text: string, native: boolean): PastedRoute {
  const trimmed = text.trim();
  const link = parseSharedText(trimmed);
  if (link.kind === 'invalid') return { to: 'invalid' };
  if (native || isSpotify(link)) return { to: 'share', text: trimmed };
  return { to: 'search', url: trimmed };
}
