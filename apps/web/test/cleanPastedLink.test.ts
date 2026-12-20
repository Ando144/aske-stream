import { describe, expect, it } from 'vitest';
import { cleanPastedLink } from '../src/lib/url';

describe('cleanPastedLink', () => {
  it('trims spaces, tabs and newlines around a link', () => {
    expect(cleanPastedLink('  https://youtu.be/abc123def45 \n')).toBe(
      'https://youtu.be/abc123def45',
    );
    expect(cleanPastedLink('\thttps://www.youtube.com/playlist?list=PLx\r\n')).toBe(
      'https://www.youtube.com/playlist?list=PLx',
    );
  });

  it('leaves a clean link and inner characters untouched', () => {
    expect(cleanPastedLink('https://youtu.be/a b')).toBe('https://youtu.be/a b');
    expect(cleanPastedLink('')).toBe('');
  });
});
