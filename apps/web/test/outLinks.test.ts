import { describe, expect, it } from 'vitest';
import { songOutLinks } from '../src/share/outLinks';

const VIDEO = 'abc_DEF-123';

describe('songOutLinks', () => {
  it('links to the video when the id is valid', () => {
    const links = songOutLinks({ title: 'Song', artist: 'Band', videoId: VIDEO });
    expect(links.youtube).toBe(`https://www.youtube.com/watch?v=${VIDEO}`);
    expect(links.youtubeIsSearch).toBe(false);
    expect(links.spotify).toBe('https://open.spotify.com/search/Song%20Band');
  });

  it.each([undefined, null, '', 'bad id', 'a'.repeat(64)])(
    'searches YouTube for a song without a usable video (%s)',
    (videoId) => {
      const links = songOutLinks({ title: 'Song', artist: 'Band', videoId });
      expect(links.youtube).toBe('https://www.youtube.com/results?search_query=Song%20Band');
      expect(links.youtubeIsSearch).toBe(true);
    },
  );

  it('collapses spaces and works without an artist', () => {
    const links = songOutLinks({ title: '  Two   words \n', artist: '  ' });
    expect(links.spotify).toBe('https://open.spotify.com/search/Two%20words');
  });

  it.each(['A & B', 'AC/DC', 'Track #1?', 'Canción española', 'Party 🎉', '100% ñ'])(
    'keeps «%s» intact inside a valid address',
    (title) => {
      const links = songOutLinks({ title, artist: '' });
      const search = new URL(links.youtube);
      expect(search.searchParams.get('search_query')).toBe(title);
      expect(search.hash).toBe('');
      const spotify = new URL(links.spotify);
      expect(spotify.pathname.split('/')).toHaveLength(3);
      expect(decodeURIComponent(spotify.pathname.split('/')[2]!)).toBe(title);
    },
  );

  it('does not fail on a title cut in the middle of an emoji', () => {
    expect(() => songOutLinks({ title: 'Cut \ud83c', artist: '' })).not.toThrow();
  });
});
