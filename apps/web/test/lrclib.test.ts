import { describe, expect, it, vi } from 'vitest';
import { cleanArtist, cleanTitle, fetchLyrics, LyricsNetworkError } from '../src/lyrics/lrclib';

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
    expect(cleanTitle('Song (feat. X) (Remastered 2011)')).toBe('Song (feat. X)');
  });
  it('removes trailing ft.', () => expect(cleanTitle('Song ft. X')).toBe('Song'));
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
  it('returns the /get result with clean params and no headers', async () => {
    const f = vi.fn(async () => json(hit()));
    const r = await fetchLyrics(q, f as unknown as typeof fetch);
    expect(r?.synced).toEqual([{ timeMs: 1000, text: 'hi' }]);
    expect(r?.plain).toBe('hi');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit | undefined];
    expect(url).toContain('https://lrclib.net/api/get?');
    expect(url).toContain('track_name=Song&');
    expect(url).toContain('duration=200');
    expect(init?.headers).toBeUndefined();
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
});
