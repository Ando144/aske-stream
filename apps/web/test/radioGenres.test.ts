import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dictionaries } from '../src/i18n';
import { countryName, defaultCountry, GENRES } from '../src/lib/radioGenres';
import { savePref } from '../src/lib/storage';

describe('GENRES', () => {
  it('has eight genres with fixed Radio Browser tags', () => {
    expect(GENRES.map((g) => g.tag)).toEqual([
      'news',
      'pop',
      'rock',
      'jazz',
      'classical',
      'electronic',
      'sports',
      'latin',
    ]);
  });

  it('has a label in every language', () => {
    for (const messages of Object.values(dictionaries)) {
      for (const genre of GENRES) expect(messages[genre.label]).toBeTruthy();
    }
  });
});

describe('defaultCountry', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    });
  });

  it('comes from the phone language', () => {
    vi.stubGlobal('navigator', { language: 'es-ES' });
    expect(defaultCountry()).toBe('ES');
    vi.stubGlobal('navigator', { language: 'eu' });
    expect(defaultCountry()).toBe('');
  });

  it('prefers the chosen one, also "all countries"', () => {
    vi.stubGlobal('navigator', { language: 'es-ES' });
    savePref('radio-country', 'FR');
    expect(defaultCountry()).toBe('FR');
    savePref('radio-country', '');
    expect(defaultCountry()).toBe('');
  });
});

describe('countryName', () => {
  it('names the country in the language of the app', () => {
    expect(countryName('ES', 'en')).toBe('Spain');
    expect(countryName('ES', 'es')).toBe('España');
  });

  it('falls back to the code when it is not valid', () => {
    expect(countryName('???', 'en')).toBe('???');
  });
});
