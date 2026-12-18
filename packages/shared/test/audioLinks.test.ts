import { describe, expect, it } from 'vitest';
import {
  AUDIO_LINK_MAX,
  AUDIO_SITES_MIN_SERVER,
  isAudioSiteUrl,
  parseAudioLink,
} from '../src/audioLinks';

describe('parseAudioLink: SoundCloud', () => {
  it('accepts a track and canonicalises it', () => {
    expect(parseAudioLink('https://SoundCloud.com/artist/my-song?si=abc#t=10')).toEqual({
      kind: 'track',
      site: 'soundcloud',
      url: 'https://soundcloud.com/artist/my-song',
    });
    expect(parseAudioLink('http://www.soundcloud.com/artist/song/')).toMatchObject({
      kind: 'track',
      url: 'https://soundcloud.com/artist/song',
    });
    expect(parseAudioLink('https://m.soundcloud.com/artist/song')).toMatchObject({ kind: 'track' });
  });

  it('accepts on.soundcloud.com short links as they are', () => {
    expect(parseAudioLink('https://on.soundcloud.com/AbC123')).toEqual({
      kind: 'track',
      site: 'soundcloud',
      url: 'https://on.soundcloud.com/AbC123',
    });
  });

  it('flags sets and profiles as unsupported', () => {
    expect(parseAudioLink('https://soundcloud.com/artist/sets/mix')).toEqual({
      kind: 'unsupported',
      site: 'soundcloud',
      what: 'playlist',
    });
    expect(parseAudioLink('https://soundcloud.com/artist')).toMatchObject({ what: 'profile' });
    expect(parseAudioLink('https://soundcloud.com/artist/likes')).toMatchObject({
      what: 'profile',
    });
    expect(parseAudioLink('https://soundcloud.com/artist/tracks')).toMatchObject({
      what: 'profile',
    });
  });
});

describe('parseAudioLink: Bandcamp', () => {
  it('accepts a track', () => {
    expect(parseAudioLink('https://artist.bandcamp.com/track/my-song?from=embed')).toEqual({
      kind: 'track',
      site: 'bandcamp',
      url: 'https://artist.bandcamp.com/track/my-song',
    });
  });

  it('flags albums and profiles as unsupported', () => {
    expect(parseAudioLink('https://artist.bandcamp.com/album/record')).toEqual({
      kind: 'unsupported',
      site: 'bandcamp',
      what: 'album',
    });
    expect(parseAudioLink('https://artist.bandcamp.com/')).toMatchObject({ what: 'profile' });
    expect(parseAudioLink('https://artist.bandcamp.com/music')).toMatchObject({ what: 'profile' });
  });
});

describe('parseAudioLink: rejects', () => {
  it.each([
    'https://soundcloud.com.evil.io/a/b',
    'https://bandcamp.com@evil.io/track/x',
    'https://evil.io/soundcloud.com/a/b',
    'https://notsoundcloud.com/a/b',
    'https://evilbandcamp.com/track/x',
    'https://artist.bandcamp.com.evil.io/track/x',
    'https://bandcamp.com/track/x',
    'ftp://soundcloud.com/a/b',
    'javascript:alert(1)',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'not a url',
    '',
  ])('returns null for %s', (input) => {
    expect(parseAudioLink(input)).toBeNull();
    expect(isAudioSiteUrl(input)).toBe(false);
  });

  it('rejects over-long input', () => {
    const long = `https://soundcloud.com/artist/${'a'.repeat(AUDIO_LINK_MAX)}`;
    expect(parseAudioLink(long)).toBeNull();
  });
});

describe('isAudioSiteUrl', () => {
  it('is true for any link on the allowed hosts, even unsupported ones', () => {
    expect(isAudioSiteUrl('https://soundcloud.com/artist/sets/x')).toBe(true);
    expect(isAudioSiteUrl('https://artist.bandcamp.com/track/x')).toBe(true);
  });
});

describe('AUDIO_SITES_MIN_SERVER', () => {
  it('is 0.17.0', () => {
    expect(AUDIO_SITES_MIN_SERVER).toBe('0.17.0');
  });
});
