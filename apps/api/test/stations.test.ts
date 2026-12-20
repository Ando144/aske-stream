import { describe, expect, it } from 'vitest';
import { LIMITS } from '@aske/shared';
import { optionalHttpUrl, SaveStation } from '../src/routes/stations';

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
