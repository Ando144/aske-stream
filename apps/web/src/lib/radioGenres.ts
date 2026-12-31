import type { MessageKey } from '../i18n';
import { loadValue } from './storage';

export interface Genre {
  /** Radio Browser tag, the same in every language. */
  tag: string;
  label: MessageKey;
  background: string;
  color: string;
}

const genre = (tag: string, label: MessageKey, background: string, color: string): Genre => ({
  tag,
  label,
  background,
  color,
});

export const GENRES: Genre[] = [
  genre('news', 'radioHome.genreNews', '#f2a93b', '#2a1702'),
  genre('pop', 'radioHome.genrePop', '#8a3d10', '#fff0d2'),
  genre('rock', 'radioHome.genreRock', '#b04f0b', '#ffffff'),
  genre('jazz', 'radioHome.genreJazz', '#fff0d2', '#2a1702'),
  genre('classical', 'radioHome.genreClassical', '#5a3a22', '#fff0d2'),
  genre('electronic', 'radioHome.genreElectronic', '#e0862a', '#2a1702'),
  genre('sports', 'radioHome.genreSports', '#c4650f', '#fff0d2'),
  genre('latin', 'radioHome.genreLatin', '#f2a93b', '#2a1702'),
];

/** The country chosen in the catalog ('' is every country), else the one of the phone language. */
export function defaultCountry(): string {
  const saved = loadValue<string | null>('radio-country', null);
  if (saved !== null) return saved;
  const region = navigator.language.split('-')[1];
  return region && region.length === 2 ? region.toUpperCase() : '';
}

export function countryName(code: string, language: string): string {
  try {
    return new Intl.DisplayNames([language, 'es'], { type: 'region' }).of(code) ?? code;
  } catch {
    // Not a region code: show it as it is.
    return code;
  }
}
