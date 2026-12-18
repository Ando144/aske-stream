import { describe, expect, it } from 'vitest';
import { parseSharedText } from '../src/share/sharedLink';

describe('parseSharedText', () => {
  it('finds a video link inside a sentence', () => {
    expect(parseSharedText('Mira esto https://youtu.be/abc123def45?si=x')).toEqual({
      kind: 'video',
      videoId: 'abc123def45',
      url: 'https://youtu.be/abc123def45?si=x',
    });
  });

  it('accepts watch, mobile and shorts links', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=abc123def45',
      'https://m.youtube.com/watch?v=abc123def45',
      'https://youtube.com/shorts/abc123def45',
    ]) {
      expect(parseSharedText(url)).toEqual({ kind: 'video', videoId: 'abc123def45', url });
    }
  });

  it('prefers the video over the list it was opened in', () => {
    const url = 'https://music.youtube.com/watch?v=abc123def45&list=PL1l6AxQgMSitYk_LSlj';
    expect(parseSharedText(url)).toEqual({ kind: 'video', videoId: 'abc123def45', url });
  });

  it('prefers the video even when the list is an automatic mix', () => {
    const url = 'https://www.youtube.com/watch?v=abc123def45&list=RDabc123def45';
    expect(parseSharedText(url).kind).toBe('video');
  });

  it('recognises a playlist link', () => {
    const url = 'https://www.youtube.com/playlist?list=PL1l6AxQgMSitYk_LSlj';
    expect(parseSharedText(url)).toEqual({
      kind: 'playlist',
      playlistId: 'PL1l6AxQgMSitYk_LSlj',
      url,
    });
  });

  it('blocks mixes and personal lists', () => {
    expect(parseSharedText('https://www.youtube.com/playlist?list=RDCLAK5uy_abcdef')).toEqual({
      kind: 'blocked',
      reason: 'mix',
    });
    expect(parseSharedText('https://music.youtube.com/playlist?list=LM')).toEqual({
      kind: 'blocked',
      reason: 'personal',
    });
  });

  it('skips links that are not YouTube and drops trailing punctuation', () => {
    expect(parseSharedText('https://example.com y (https://youtu.be/abc123def45).')).toEqual({
      kind: 'video',
      videoId: 'abc123def45',
      url: 'https://youtu.be/abc123def45',
    });
  });

  it('rejects everything else', () => {
    for (const text of [
      '',
      'hola',
      'https://example.com',
      'https://www.youtube.com/',
      'https://www.youtube.com/watch?v=<script>',
      'https://youtube.com.evil.com/watch?v=abc123def45',
      'ftp://youtu.be/abc123def45',
    ]) {
      expect(parseSharedText(text)).toEqual({ kind: 'invalid' });
    }
  });

  it('only reads the first 2000 characters', () => {
    const link = ' https://youtu.be/abc123def45';
    expect(parseSharedText('a'.repeat(10_000))).toEqual({ kind: 'invalid' });
    expect(parseSharedText('a'.repeat(2000) + link)).toEqual({ kind: 'invalid' });
    expect(parseSharedText('http://'.repeat(1500))).toEqual({ kind: 'invalid' });
  });
});

describe('parseSharedText with Spotify links', () => {
  const id = '37i9dQZF1DXcBWIGoYBM5M';

  it('recognises what Spotify shares: a title and a link with ?si=', () => {
    const text = `Mira esta playlist: Mi verano https://open.spotify.com/playlist/${id}?si=abc123`;
    expect(parseSharedText(text)).toEqual({ kind: 'spotify', text });
  });

  it('recognises localised and short links', () => {
    for (const text of [
      `https://open.spotify.com/intl-es/playlist/${id}?si=x`,
      'https://spotify.link/AbC123xyz',
      'https://spotify.app.link/AbC123xyz',
    ]) {
      expect(parseSharedText(text)).toEqual({ kind: 'spotify', text });
    }
  });

  it('blocks albums, songs and artists', () => {
    for (const what of ['album', 'track', 'artist', 'episode']) {
      expect(parseSharedText(`https://open.spotify.com/${what}/${id}?si=x`)).toEqual({
        kind: 'blocked',
        reason: 'spotifyOther',
      });
    }
  });

  it('looks for Spotify before YouTube', () => {
    const text = `https://youtu.be/abc123def45 https://open.spotify.com/playlist/${id}`;
    expect(parseSharedText(text).kind).toBe('spotify');
  });

  it('does not take a Spotify address nested in another link', () => {
    const text = `https://example.com/?u=https://open.spotify.com/playlist/${id}`;
    expect(parseSharedText(text)).toEqual({ kind: 'invalid' });
  });

  it('keeps only the first 2000 characters of the text', () => {
    const start = `https://open.spotify.com/playlist/${id} `;
    const text = start + 'a'.repeat(5000);
    expect(parseSharedText(text)).toEqual({ kind: 'spotify', text: text.slice(0, 2000) });
  });
});

describe('parseSharedText with SoundCloud and Bandcamp', () => {
  it('reads the text the SoundCloud app shares', () => {
    const text =
      'Listen to Night Drive by Some Artist on #SoundCloud\nhttps://on.soundcloud.com/AbC123xyz';
    expect(parseSharedText(text)).toEqual({
      kind: 'audio',
      site: 'soundcloud',
      url: 'https://on.soundcloud.com/AbC123xyz',
    });
  });

  it('reads a SoundCloud track link and drops the tracking query', () => {
    expect(
      parseSharedText('https://soundcloud.com/some-artist/night-drive?si=abc&utm_source=clipboard'),
    ).toEqual({
      kind: 'audio',
      site: 'soundcloud',
      url: 'https://soundcloud.com/some-artist/night-drive',
    });
  });

  it('reads a Bandcamp track link inside a sentence', () => {
    expect(
      parseSharedText('Escucha esto: https://someband.bandcamp.com/track/first-light.'),
    ).toEqual({
      kind: 'audio',
      site: 'bandcamp',
      url: 'https://someband.bandcamp.com/track/first-light',
    });
  });

  it('blocks sets and albums with their own reason', () => {
    for (const text of [
      'https://soundcloud.com/some-artist/sets/summer-mix',
      'https://someband.bandcamp.com/album/first-album',
    ]) {
      expect(parseSharedText(text)).toEqual({ kind: 'blocked', reason: 'audioList' });
    }
  });

  it('does not trust look-alike hosts', () => {
    expect(parseSharedText('https://soundcloud.com.evil.io/a/b').kind).toBe('invalid');
    expect(parseSharedText('https://bandcamp.com@evil.io/track/x').kind).toBe('invalid');
  });

  it('still prefers a YouTube link when the text has both', () => {
    const text = 'https://youtu.be/abc123def45 https://soundcloud.com/a/b';
    expect(parseSharedText(text).kind).toBe('video');
  });
});
