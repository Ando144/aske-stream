import { describe, expect, it } from 'vitest';
import { isKnown, knownSongs, songKey, videoKeys } from '../src/similar/dedupe';

describe('songKey', () => {
  it('ignores noise words, brackets, accents and VEVO', () => {
    expect(songKey('Bohemian Rhapsody (Official Video)', 'QueenVEVO')).toBe(
      songKey('Bohemian Rhapsody', 'Queen'),
    );
    expect(songKey('Canción [Lyrics]', 'Ámbar - Topic')).toBe(songKey('Cancion', 'Ambar'));
  });
});

describe('videoKeys / isKnown', () => {
  const known = knownSongs([{ title: 'Bohemian Rhapsody', artist: 'Queen', sourceRef: null }]);

  it('reads "Artist - Title" video names', () => {
    const video = {
      id: 'x',
      title: 'Queen - Bohemian Rhapsody [Lyrics]',
      author: 'Lyrics Channel',
    };
    expect(videoKeys(video)).toHaveLength(2);
    expect(isKnown(video, known)).toBe(true);
  });

  it('matches by video id and lets new songs through', () => {
    const withRef = knownSongs([{ title: 'a', artist: 'b', sourceRef: 'vid' }]);
    expect(isKnown({ id: 'vid', title: 'z', author: 'y' }, withRef)).toBe(true);
    expect(isKnown({ id: 'n', title: 'Other', author: 'Band' }, known)).toBe(false);
  });

  it('counts extra ids with no title', () => {
    const extra = knownSongs([], ['seen']);
    expect(isKnown({ id: 'seen', title: 't', author: 'a' }, extra)).toBe(true);
  });

  it('reads dashes and extra parts in video titles', () => {
    const dash = { id: 'x', title: 'Queen – Bohemian Rhapsody', author: 'Fan' };
    const live = { id: 'y', title: 'Queen - Bohemian Rhapsody - Live Aid', author: 'Fan' };
    expect(isKnown(dash, known)).toBe(true);
    expect(isKnown(live, known)).toBe(true);
  });

  it('never matches on an empty title', () => {
    const intro = knownSongs([{ title: '(Intro)', artist: 'Queen' }]);
    expect(isKnown({ id: 'z', title: 'Queen - [Official Video]', author: 'Other' }, intro)).toBe(
      false,
    );
    expect(songKey('Video Games', 'Lana')).not.toBe(songKey('Games', 'Lana'));
  });
});
