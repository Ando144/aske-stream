/** Placeholder art of a station without a logo: two initials on a colour of the amber palette. */

export const STATION_COLORS = [
  { background: '#fff0d2', color: '#2a1702' },
  { background: '#f2a93b', color: '#2a1702' },
  { background: '#c4650f', color: '#fff0d2' },
  { background: '#e0862a', color: '#2a1702' },
  { background: '#8a3d10', color: '#fff0d2' },
  { background: '#5a3a22', color: '#fff0d2' },
] as const;

export function stationInitials(name: string): string {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  const [first, second] = words;
  if (!first) return '♪';
  const letters = second ? [...first][0]! + [...second][0]! : [...first].slice(0, 2).join('');
  return letters.toLocaleUpperCase();
}

/** The same name always gets the same colour, on every device. */
export function stationColor(name: string): (typeof STATION_COLORS)[number] {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return STATION_COLORS[hash % STATION_COLORS.length]!;
}

/** Country codes and codecs are upper case; what is left of a subtitle are the tags. */
const NOT_A_TAG = /^[A-Z0-9+,.\s-]*( \d+ kbps)?$/;

/** First genre in a station subtitle ("ES · jazz, smooth · MP3 128 kbps"); '' if none. */
export function stationGenre(subtitle: string): string {
  const tags = subtitle.split(' · ').find((part) => !NOT_A_TAG.test(part));
  const first = tags?.split(',')[0]?.trim() ?? '';
  return first.charAt(0).toLocaleUpperCase() + first.slice(1);
}
