import { describe, expect, it } from 'vitest';
import { STATION_COLORS, stationColor, stationGenre, stationInitials } from '../src/lib/stationArt';

describe('stationInitials', () => {
  it('takes the first letter of the first two words', () => {
    expect(stationInitials('Jazz Azotea')).toBe('JA');
    expect(stationInitials('  onda   norte fm ')).toBe('ON');
  });

  it('takes two letters of a single word', () => {
    expect(stationInitials('Gaztea')).toBe('GA');
    expect(stationInitials('X')).toBe('X');
  });

  it('skips punctuation and keeps accents and digits', () => {
    expect(stationInitials('(Éter) - 3')).toBe('É3');
    expect(stationInitials('!!!')).toBe('♪');
    expect(stationInitials('')).toBe('♪');
  });
});

describe('stationColor', () => {
  it('is stable and part of the palette', () => {
    expect(stationColor('Radio Faro')).toEqual(stationColor('Radio Faro'));
    expect(STATION_COLORS).toContain(stationColor('Radio Faro'));
  });

  it('spreads names over several colours', () => {
    const names = ['Jazz Azotea', 'Radio Faro', 'Onda Norte', 'Kilómetro Cero', 'Rock Garaje'];
    expect(new Set(names.map(stationColor)).size).toBeGreaterThan(2);
  });
});

describe('stationGenre', () => {
  it('takes the first tag of the subtitle', () => {
    expect(stationGenre('ES · jazz,smooth · MP3 128 kbps')).toBe('Jazz');
    expect(stationGenre('ES · pop rock, hits · AAC')).toBe('Pop rock');
  });

  it('is empty when there are no tags', () => {
    expect(stationGenre('ES · MP3 128 kbps')).toBe('');
    expect(stationGenre('AAC+')).toBe('');
    expect(stationGenre('UNKNOWN')).toBe('');
    expect(stationGenre('')).toBe('');
  });
});
