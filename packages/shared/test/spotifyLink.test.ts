import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  findSpotifyPlaylistId,
  isShortLinkCode,
  isSpotifyPlaylistId,
  parseSpotifyEmbed,
  parseSpotifyLink,
  shortLinkUrl,
  spotifyEmbedUrl,
  spotifyPlaylistUrl,
} from '../src/spotify/link';

const ID = '37i9dQZF1DXcBWIGoYBM5M';
const playlist = { kind: 'playlist', id: ID };
const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/spotify-embed-${name}.html`, import.meta.url), 'utf8');
const page = (entity: unknown) =>
  `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ entity })}</script>`;

describe('parseSpotifyLink', () => {
  it.each([
    `https://open.spotify.com/playlist/${ID}`,
    `https://open.spotify.com/playlist/${ID}?si=abc123`,
    `http://open.spotify.com/playlist/${ID}`,
    `HTTPS://OPEN.Spotify.COM/playlist/${ID}`,
    `https://open.spotify.com/intl-es/playlist/${ID}`,
    `open.spotify.com/embed/playlist/${ID}`,
    `https://open.spotify.com/user/someone/playlist/${ID}`,
    `spotify:playlist:${ID}`,
    `spotify:user:someone:playlist:${ID}`,
    `Mira mi lista en Spotify: https://open.spotify.com/playlist/${ID}.`,
    `(https://open.spotify.com/playlist/${ID})`,
    `https://example.com/first y luego https://open.spotify.com/playlist/${ID}`,
  ])('finds the playlist in %j', (input) => {
    expect(parseSpotifyLink(input)).toEqual(playlist);
  });

  it.each([
    'https://spotify.link/AbC123xyz',
    'https://spotify.app.link/AbC123xyz?_p=1',
    'spotify.link/AbC123xyz',
    'Escucha esto https://spotify.link/AbC123xyz !',
  ])('reads the short link %j', (input) => {
    expect(parseSpotifyLink(input)).toEqual({ kind: 'short', code: 'AbC123xyz' });
  });

  it.each([
    [`https://open.spotify.com/album/${ID}`, 'album'],
    [`https://open.spotify.com/intl-es/track/${ID}?si=x`, 'track'],
    [`https://open.spotify.com/artist/${ID}`, 'artist'],
    [`https://open.spotify.com/show/${ID}`, 'show'],
    [`spotify:episode:${ID}`, 'episode'],
    ['https://open.spotify.com/user/someone', 'user'],
    ['https://open.spotify.com/', 'other'],
    [`https://open.spotify.com/embed/album/${ID}`, 'album'],
  ])('%j is unsupported (%s)', (input, what) => {
    expect(parseSpotifyLink(input)).toEqual({ kind: 'unsupported', what });
  });

  it.each([
    '',
    'just text',
    'https://open.spotify.com/playlist/short',
    `https://open.spotify.com/playlist/${ID}X`,
    'spotify:playlist:short',
    `https://open.spotify.com.evil.com/playlist/${ID}`,
    `open.spotify.com.evil.com/playlist/${ID}`,
    `https://evilopen.spotify.com.co/playlist/${ID}`,
    `evil.com/open.spotify.com/playlist/${ID}`,
    `https://evil.com/?u=https://open.spotify.com/playlist/${ID}`,
    'https://spotify.link.evil.com/AbC123xyz',
    'https://spotify.link/abc',
    `${' '.repeat(2000)}https://open.spotify.com/playlist/${ID}`,
  ])('%j -> null', (input) => {
    expect(parseSpotifyLink(input)).toBeNull();
  });
});

describe('validators and URLs', () => {
  it('validates ids and codes', () => {
    expect(isSpotifyPlaylistId(ID)).toBe(true);
    expect(isSpotifyPlaylistId(ID.slice(1))).toBe(false);
    expect(isShortLinkCode('AbC123')).toBe(true);
    expect(isShortLinkCode('a/b123')).toBe(false);
  });
  it('builds the URLs', () => {
    expect(spotifyEmbedUrl(ID)).toBe(`https://open.spotify.com/embed/playlist/${ID}`);
    expect(spotifyPlaylistUrl(ID)).toBe(`https://open.spotify.com/playlist/${ID}`);
    expect(shortLinkUrl('AbC123')).toBe('https://spotify.link/AbC123');
  });
});

describe('findSpotifyPlaylistId', () => {
  it.each([
    `<a href="https://open.spotify.com/playlist/${ID}?si=1">open</a>`,
    `{"url":"https:\\/\\/open.spotify.com\\/playlist\\/${ID}"}`,
    `https://x.test/?url=https%3A%2F%2Fopen.spotify.com%2Fplaylist%2F${ID}`,
    `https://open.spotify.com/intl-es/playlist/${ID}`,
  ])('finds it in %j', (input) => {
    expect(findSpotifyPlaylistId(input)).toBe(ID);
  });
  it.each(['<html></html>', `https://open.spotify.com/album/${ID}`])('%j -> null', (input) => {
    expect(findSpotifyPlaylistId(input)).toBeNull();
  });
});

describe('parseSpotifyEmbed', () => {
  it('reads a playlist with several artists', () => {
    expect(parseSpotifyEmbed(fixture('normal'), ID)).toEqual({
      ok: true,
      maybeTruncated: false,
      playlist: {
        name: 'Mi lista',
        sourceUrl: `https://open.spotify.com/playlist/${ID}`,
        tracks: [
          {
            title: 'Sure Song',
            artists: ['Band', 'Other'],
            durationMs: 200000,
            spotifyId: '0123456789abcdefghijkl',
          },
          {
            title: 'Txoriak txori',
            artists: ['Mikel Laboa'],
            durationMs: 185500,
            spotifyId: '1123456789abcdefghijkl',
          },
          {
            title: 'Trio',
            artists: ['Uno', 'Dos', 'Tres'],
            durationMs: 240000,
            spotifyId: '2123456789abcdefghijkl',
          },
        ],
      },
    });
  });

  it('flags exactly 100 tracks as maybe truncated', () => {
    const result = parseSpotifyEmbed(fixture('100'), ID);
    expect(result).toMatchObject({ ok: true, maybeTruncated: true });
  });

  it('flags maybe truncated from the raw count, before invalid items are dropped', () => {
    const trackList = Array.from({ length: 100 }, (_, i) => (i < 2 ? null : { title: `S${i}` }));
    const result = parseSpotifyEmbed(page({ title: 'Mix', trackList }), ID);
    expect(result).toMatchObject({ ok: true, maybeTruncated: true });
    expect(result.ok && result.playlist.tracks.length).toBe(98);
  });

  it('accepts an empty playlist', () => {
    expect(parseSpotifyEmbed(fixture('empty'), ID)).toEqual({
      ok: true,
      maybeTruncated: false,
      playlist: { name: 'Vacía', sourceUrl: spotifyPlaylistUrl(ID), tracks: [] },
    });
  });

  it.each([
    ['not-found', 'not_found'],
    ['changed', 'changed'],
    ['broken-json', 'changed'],
  ])('%s -> %s', (name, reason) => {
    expect(parseSpotifyEmbed(fixture(name), ID)).toEqual({ ok: false, reason });
  });

  it('caps the list at 1000 tracks', () => {
    const trackList = Array.from({ length: 1200 }, (_, i) => ({ title: `S${i}` }));
    const result = parseSpotifyEmbed(page({ title: 'Big', trackList }), ID);
    expect(result.ok && result.playlist.tracks.length).toBe(1000);
  });

  it.each([
    [{ name: 'X', trackList: [null, 7, {}] }],
    [{ trackList: [{ title: 'No list name' }] }],
    [{ trackList: [] }],
  ])('unreadable entity %j -> changed', (entity) => {
    expect(parseSpotifyEmbed(page(entity), ID)).toEqual({ ok: false, reason: 'changed' });
  });

  it('survives very deep JSON', () => {
    const deep = '['.repeat(50000) + ']'.repeat(50000);
    const html = `<script id="__NEXT_DATA__" type="application/json">${deep}</script>`;
    expect(parseSpotifyEmbed(html, ID).ok).toBe(false);
  });
});
