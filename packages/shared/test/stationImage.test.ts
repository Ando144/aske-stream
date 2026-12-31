import { describe, expect, it } from 'vitest';
import { LIMITS } from '../src/index';
import { isStationImage } from '../src/stationImage';

const prefix = 'data:image/jpeg;base64,';
const jpegOf = (length: number) => prefix + 'A'.repeat(length - prefix.length);

describe('isStationImage', () => {
  it.each(['', 'https://a.com/logo.png', 'http://a.com/x', `${prefix}/9j/4AAQ+w==`])(
    'accepts "%s"',
    (value) => expect(isStationImage(value)).toBe(true),
  );

  it.each([
    'data:text/html;base64,PGI+',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/png;base64,AAAA',
    'data:image/jpeg,<svg>',
    `${prefix}"><script>`,
    prefix,
    'javascript:alert(1)',
    'ftp://a.com/x.jpg',
    'not a url',
  ])('rejects "%s"', (value) => expect(isStationImage(value)).toBe(false));

  it('has a size limit for photos and another one for addresses', () => {
    expect(LIMITS.stationImageMax).toBe(40_000);
    expect(isStationImage(jpegOf(LIMITS.stationImageMax))).toBe(true);
    expect(isStationImage(jpegOf(LIMITS.stationImageMax + 1))).toBe(false);
    expect(isStationImage('https://a.com/' + 'x'.repeat(LIMITS.urlMax))).toBe(false);
  });
});
