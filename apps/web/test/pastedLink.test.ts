import { describe, expect, it } from 'vitest';
import { routePastedText } from '../src/share/pastedLink';

const PLAYLIST = 'https://open.spotify.com/playlist/0123456789abcdefghijkl?si=abc';
const ALBUM = 'https://open.spotify.com/album/0123456789abcdefghijkl';
const VIDEO = 'https://music.youtube.com/watch?v=dQw4w9WgXcQ';

describe('routePastedText', () => {
  it.each([true, false])('sends Spotify links to share (native: %s)', (native) => {
    expect(routePastedText(PLAYLIST, native)).toEqual({ to: 'share', text: PLAYLIST });
    expect(routePastedText(ALBUM, native)).toEqual({ to: 'share', text: ALBUM });
  });

  it('sends YouTube links to share on the phone', () => {
    expect(routePastedText(VIDEO, true)).toEqual({ to: 'share', text: VIDEO });
  });

  it('sends YouTube links to search on the web, trimmed', () => {
    expect(routePastedText(`  ${VIDEO}\n`, false)).toEqual({ to: 'search', url: VIDEO });
  });

  it('treats blocked YouTube lists like any other YouTube link', () => {
    const mix = 'https://www.youtube.com/playlist?list=RDdQw4w9WgXcQ';
    expect(routePastedText(mix, true).to).toBe('share');
    expect(routePastedText(mix, false).to).toBe('search');
  });

  it.each(['', '   ', 'hola', 'https://example.com/song'])('rejects %j', (text) => {
    expect(routePastedText(text, true)).toEqual({ to: 'invalid' });
    expect(routePastedText(text, false)).toEqual({ to: 'invalid' });
  });
});
