import { describe, expect, it, vi } from 'vitest';
import {
  cleanArtist,
  cleanTitle,
  fetchLyrics,
  LRCLIB_CLIENT,
  LyricsNetworkError,
  pickByConsensus,
  titleVariants,
} from '../src/lyrics/lrclib';

const q = {
  title: 'Song (Official Video)',
  artist: 'Band - Topic',
  album: 'Alb',
  durationSec: 200,
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const hit = (extra = {}) => ({
  syncedLyrics: '[00:01.00]hi',
  plainLyrics: 'hi',
  instrumental: false,
  duration: 200,
  artistName: 'Band',
  ...extra,
});

describe('cleanTitle', () => {
  it('removes bracketed noise', () => {
    expect(cleanTitle('Song (Official Video)')).toBe('Song');
    expect(cleanTitle('Song [Lyrics] | Artist')).toBe('Song');
    expect(cleanTitle('Song (feat. X) (Remastered 2011)')).toBe('Song');
  });
  it('removes trailing ft.', () => expect(cleanTitle('Song ft. X')).toBe('Song'));
  it.each([
    ['Song (Video Oficial)', 'Song'],
    ['Canción [Videoclip Oficial]', 'Canción'],
    ['Canción (Letra)', 'Canción'],
    ['Canción (Audio Oficial)', 'Canción'],
    ['Song [Official Music Video]', 'Song'],
    ['Song (Visualizer)', 'Song'],
    ['Song (ft. Someone)', 'Song'],
    ['Song [feat. Someone Else]', 'Song'],
    ['Song (with Someone)', 'Song'],
    ['Song - Remastered 2011', 'Song'],
    ['Song - 2011 Remaster', 'Song'],
    ['Song - Radio Edit', 'Song'],
    ['\u201CSong\u201D', 'Song'],
    ['\u{1F525} Song \u{1F3B5}', 'Song'],
    ['Song (Live)', 'Song (Live)'],
    ['Song (En directo)', 'Song (En directo)'],
  ])('cleans %s', (input, expected) => expect(cleanTitle(input)).toBe(expected));
  it('drops the artist prefix only when it matches', () => {
    expect(cleanTitle('Queen - Bohemian Rhapsody', 'Queen - Topic')).toBe('Bohemian Rhapsody');
    expect(cleanTitle('Queen - Bohemian Rhapsody', 'Someone')).toBe('Queen - Bohemian Rhapsody');
  });
  it('never returns empty', () => expect(cleanTitle('(Official Video)')).toBe('(Official Video)'));
});

describe('cleanArtist', () => {
  it('cleans suffixes and takes the first artist', () => {
    expect(cleanArtist('Artist - Topic')).toBe('Artist');
    expect(cleanArtist('ArtistVEVO')).toBe('Artist');
    expect(cleanArtist('A & B')).toBe('A');
    expect(cleanArtist('A, B')).toBe('A');
    expect(cleanArtist('A x B')).toBe('A');
    expect(cleanArtist('A feat. B')).toBe('A');
  });
});

describe('fetchLyrics', () => {
  it('returns the /get result with clean params and the client header', async () => {
    const f = vi.fn(async (u: string) => (u.includes('/get?') ? json(hit()) : json([])));
    const r = await fetchLyrics(q, f as unknown as typeof fetch);
    expect(r?.synced).toEqual([{ timeMs: 1000, text: 'hi' }]);
    expect(r?.plain).toBe('hi');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit | undefined];
    expect(url).toContain('https://lrclib.net/api/get?');
    expect(url).toContain('track_name=Song&');
    expect(url).toContain('duration=200');
    expect(init?.headers).toEqual({ 'Lrclib-Client': LRCLIB_CLIENT });
  });
  it('falls back to /search picking the closest within 3 s', async () => {
    const f = vi.fn(async (u: string) =>
      u.includes('/get?')
        ? json({}, 404)
        : json([
            hit({ duration: 210 }),
            hit({ duration: 202, plainLyrics: 'near' }),
            hit({ duration: 197, plainLyrics: 'far' }),
          ]),
    );
    const r = await fetchLyrics(q, f as unknown as typeof fetch);
    expect(r?.plain).toBe('near');
    expect(f.mock.calls[1]?.[0]).toContain('/search?q=Song+Band');
  });
  it('returns null when nothing is close', async () => {
    const f = vi.fn(async (u: string) =>
      u.includes('/get?') ? json({}, 404) : json([hit({ duration: 300 })]),
    );
    expect(await fetchLyrics(q, f as unknown as typeof fetch)).toBeNull();
  });
  it('without valid duration matches by artist', async () => {
    const f = vi.fn(async (u: string) =>
      u.includes('/get?')
        ? json({}, 404)
        : json([hit({ artistName: 'Other' }), hit({ artistName: 'BAND', plainLyrics: 'yes' })]),
    );
    const r = await fetchLyrics({ ...q, durationSec: 0 }, f as unknown as typeof fetch);
    expect(r?.plain).toBe('yes');
  });
  it('throws LyricsNetworkError on 500 and on network failure', async () => {
    const e500 = vi.fn(async () => json({}, 500));
    await expect(fetchLyrics(q, e500 as unknown as typeof fetch)).rejects.toBeInstanceOf(
      LyricsNetworkError,
    );
    const down = vi.fn(async () => {
      throw new TypeError('fail');
    });
    await expect(fetchLyrics(q, down as unknown as typeof fetch)).rejects.toBeInstanceOf(
      LyricsNetworkError,
    );
  });
  it('throws LyricsNetworkError when the answer is not JSON', async () => {
    const bad = vi.fn(async () => new Response('<html>', { status: 200 }));
    await expect(fetchLyrics(q, bad as unknown as typeof fetch)).rejects.toBeInstanceOf(
      LyricsNetworkError,
    );
    const badSearch = vi.fn(async (u: string) =>
      u.includes('/get?') ? json({}, 404) : new Response('nope', { status: 200 }),
    );
    await expect(fetchLyrics(q, badSearch as unknown as typeof fetch)).rejects.toBeInstanceOf(
      LyricsNetworkError,
    );
  });
  it('handles instrumental and empty results', async () => {
    const inst = vi.fn(async () =>
      json(hit({ instrumental: true, syncedLyrics: null, plainLyrics: null })),
    );
    expect((await fetchLyrics(q, inst as unknown as typeof fetch))?.instrumental).toBe(true);
    const empty = vi.fn(async (u: string) =>
      u.includes('/get?') ? json(hit({ syncedLyrics: '', plainLyrics: null })) : json([]),
    );
    expect(await fetchLyrics(q, empty as unknown as typeof fetch)).toBeNull();
  });
  it('drops synced lines stamped after the end of the song', async () => {
    const f = vi.fn(async (u: string) =>
      u.includes('/get?') ? json(hit({ syncedLyrics: '[03:30.00]late' })) : json([]),
    );
    const result = await fetchLyrics(q, f as unknown as typeof fetch);
    expect(result?.synced).toBeNull();
    expect(result?.plain).toBe('hi');
  });
  it('prefers another version whose lines fit over a stretched one', async () => {
    const f = vi.fn(async (u: string) =>
      u.includes('/get?')
        ? json(hit({ syncedLyrics: '[03:30.00]late' }))
        : json([hit({ duration: 201, syncedLyrics: '[00:05.00]fits' })]),
    );
    const result = await fetchLyrics(q, f as unknown as typeof fetch);
    expect(result?.synced?.[0]?.text).toBe('fits');
  });

  it('sends the Lrclib-Client header on every request', async () => {
    const f = vi.fn(async (u: string) => (u.includes('/get?') ? json({}, 404) : json([])));
    await fetchLyrics(q, f as unknown as typeof fetch);
    for (const call of f.mock.calls as unknown as [string, RequestInit][]) {
      expect(call[1].headers).toEqual({ 'Lrclib-Client': LRCLIB_CLIENT });
    }
  });
  it('prefers the group of agreeing candidates over a drifted /get', async () => {
    const f = vi.fn(async (u: string) =>
      u.includes('/get?')
        ? json(hit({ syncedLyrics: '[00:20.00]drift' }))
        : json([
            hit({ duration: 200, syncedLyrics: '[00:05.00]a' }),
            hit({ duration: 201, syncedLyrics: '[00:05.50]b' }),
          ]),
    );
    const r = await fetchLyrics(q, f as unknown as typeof fetch);
    expect(r?.synced?.[0]?.text).toBe('a');
  });
  it('keeps the /get result when it agrees with the group', async () => {
    const f = vi.fn(async (u: string) =>
      u.includes('/get?')
        ? json(hit({ syncedLyrics: '[00:05.20]direct' }))
        : json([hit({ syncedLyrics: '[00:05.00]a' }), hit({ syncedLyrics: '[00:05.50]b' })]),
    );
    const r = await fetchLyrics(q, f as unknown as typeof fetch);
    expect(r?.synced?.[0]?.text).toBe('direct');
  });
  it('never makes more than 6 requests for one song', async () => {
    const f = vi.fn(async (u: string) => (u.includes('/get?') ? json({}, 404) : json([])));
    await fetchLyrics(
      { ...q, title: 'Queen - Song (Live) (Remix)', artist: 'Chan' },
      f as unknown as typeof fetch,
    );
    expect(f.mock.calls.length).toBeLessThanOrEqual(6);
    expect(f.mock.calls.length).toBeGreaterThan(2);
  });
});

describe('titleVariants', () => {
  it('lists distinct spellings, at most 3', () => {
    const v = titleVariants('Queen - Song (Live)', 'Chan');
    expect(v).toEqual([
      { title: 'Queen - Song (Live)', artist: 'Chan' },
      { title: 'Queen - Song', artist: 'Chan' },
      { title: 'Song (Live)', artist: 'Queen' },
    ]);
  });
  it('has a single variant for a plain title', () => {
    expect(titleVariants('Song (Official Video)', 'Band - Topic')).toEqual([
      { title: 'Song', artist: 'Band' },
    ]);
  });
});

describe('pickByConsensus', () => {
  it('returns -1 without a group of two', () => expect(pickByConsensus([5, 20], 30)).toBe(-1));
  it('returns the first of the agreeing group when the chosen one drifts', () => {
    expect(pickByConsensus([20, 5, 5.5], 20)).toBe(1);
  });
  it('returns -1 when the chosen one agrees with the group', () => {
    expect(pickByConsensus([5, 5.5], 6)).toBe(-1);
  });
});
