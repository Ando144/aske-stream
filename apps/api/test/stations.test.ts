import { describe, expect, it } from 'vitest';
import { LIMITS } from '@aske/shared';
import { optionalHttpUrl, PatchStation, SaveStation } from '../src/routes/stations';

describe('optionalHttpUrl', () => {
  it('keeps an empty string and defaults when absent', () => {
    expect(optionalHttpUrl.parse('')).toBe('');
    expect(optionalHttpUrl.parse(undefined)).toBe('');
  });

  it('trims and accepts http and https', () => {
    expect(optionalHttpUrl.parse('  https://a.com/x.png ')).toBe('https://a.com/x.png');
    expect(optionalHttpUrl.parse('http://a.com')).toBe('http://a.com');
  });

  it.each(['javascript:alert(1)', 'data:image/png;base64,AA', 'ftp://a.com', 'not a url'])(
    'turns %s into an empty string',
    (value) => {
      expect(optionalHttpUrl.parse(value)).toBe('');
    },
  );

  it('turns over-long text into an empty string', () => {
    expect(optionalHttpUrl.parse('https://a.com/' + 'x'.repeat(LIMITS.urlMax))).toBe('');
  });
});

describe('SaveStation', () => {
  it('accepts a station with an unsafe favicon and clears it', () => {
    const parsed = SaveStation.safeParse({
      name: 'Radio',
      streamUrl: 'https://a.com/stream',
      favicon: 'javascript:x',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.favicon).toBe('');
  });
});

describe('station image', () => {
  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  const save = (favicon: string) =>
    SaveStation.parse({ name: 'Radio', streamUrl: 'https://a.com/s', favicon }).favicon;
  const patch = (favicon: string) => PatchStation.safeParse({ favicon });

  it.each(['https://a.com/logo.png', jpeg, ''])('keeps "%s" when saving and editing', (value) => {
    expect(save(value)).toBe(value);
    expect(patch(value)).toEqual({ success: true, data: { favicon: value } });
  });

  it.each([
    'data:text/html;base64,PGI+',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/jpeg;base64,' + 'A'.repeat(LIMITS.stationImageMax),
  ])('drops it when saving and rejects it when editing (%#)', (value) => {
    expect(save(value)).toBe('');
    expect(patch(value).success).toBe(false);
  });

  it('still refuses an edit with nothing to change', () => {
    expect(PatchStation.safeParse({}).success).toBe(false);
  });
});
