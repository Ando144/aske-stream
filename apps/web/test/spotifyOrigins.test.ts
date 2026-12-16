import type { SourcePlaylist, SourceTrack, TrackOutcome } from '@aske/shared/spotify/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const kv = new Map<string, unknown>();
let failNextWrite = false;

vi.mock('../src/offline/db', () => ({
  kvGet: async (key: string) => structuredClone(kv.get(key)),
  kvSet: async (key: string, value: unknown) => {
    if (failNextWrite) {
      failNextWrite = false;
      throw new Error('disk full');
    }
    kv.set(key, structuredClone(value));
  },
}));

const { findImportedOrigin, forgetOrigin, handledKeysOf, loadOrigins, onlyNewTracks, saveOrigin } =
  await import('../src/spotify/origins');

const origin = (playlistId: string, handledKeys: string[], updatedAt = 1) => ({
  playlistId,
  sourceUrl: null,
  sourceName: 'Mix',
  handledKeys,
  updatedAt,
});
const track = (title: string, spotifyId?: string): SourceTrack => ({
  title,
  artists: ['Band'],
  durationMs: 1000,
  ...(spotifyId ? { spotifyId } : {}),
});
const pick = { videoId: 'v', title: 't', author: 'a', thumbnail: '', score: 1 };

beforeEach(() => {
  kv.clear();
  failNextWrite = false;
});

describe('origins storage', () => {
  it('is empty before anything is saved', async () => {
    expect(await loadOrigins()).toEqual({});
  });

  it('saves and reads an origin under its playlist', async () => {
    await saveOrigin(origin('p1', ['a']));
    expect(await loadOrigins()).toEqual({ p1: origin('p1', ['a']) });
    expect(kv.has('spotify-origins-v1')).toBe(true);
  });

  it('merges handled keys without duplicates and keeps the newest fields', async () => {
    await saveOrigin(origin('p1', ['a', 'b']));
    await saveOrigin(origin('p1', ['b', 'c', 'c'], 2));
    expect((await loadOrigins()).p1).toEqual(origin('p1', ['a', 'b', 'c'], 2));
  });

  it('does not lose writes that overlap', async () => {
    await Promise.all([saveOrigin(origin('p1', ['a'])), saveOrigin(origin('p2', ['b']))]);
    expect(Object.keys(await loadOrigins()).sort()).toEqual(['p1', 'p2']);
  });

  it('reports a failed write and keeps working afterwards', async () => {
    failNextWrite = true;
    await expect(saveOrigin(origin('p1', ['a']))).rejects.toThrow('disk full');
    await saveOrigin(origin('p2', ['b']));
    expect(Object.keys(await loadOrigins())).toEqual(['p2']);
  });

  it('forgets one origin and leaves the others', async () => {
    await saveOrigin(origin('p1', ['a']));
    await saveOrigin(origin('p2', ['b']));
    await forgetOrigin('p1');
    expect(Object.keys(await loadOrigins())).toEqual(['p2']);
  });
});

describe('onlyNewTracks', () => {
  it('drops handled tracks by id or by text, keeping name and url', () => {
    const source: SourcePlaylist = {
      name: 'Mix',
      sourceUrl: 'https://open.spotify.com/playlist/0123456789abcdefghijkl',
      tracks: [track('One', '0123456789abcdefghijkl'), track('Twó'), track('Three')],
    };
    const res = onlyNewTracks(source, origin('p1', ['sp:0123456789abcdefghijkl', 'tx:two|band']));
    expect(res).toEqual({ ...source, tracks: [track('Three')] });
    expect(source.tracks).toHaveLength(3);
  });
});

describe('handledKeysOf', () => {
  it('counts library, sure, chosen and skipped, but not missing or unanswered', () => {
    const tracks = ['lib', 'sure', 'chosen', 'skipped', 'open', 'missing', 'failed', 'new'].map(
      (t) => track(t),
    );
    const outcomes: (TrackOutcome | null)[] = [
      { kind: 'library', trackId: 'x' },
      { kind: 'sure', pick },
      { kind: 'doubtful', candidates: [pick], choice: 'v' },
      { kind: 'doubtful', candidates: [pick], choice: null },
      { kind: 'doubtful', candidates: [pick] },
      { kind: 'missing' },
      { kind: 'missing', failed: true },
      null,
    ];
    expect(handledKeysOf(tracks, outcomes)).toEqual([
      'tx:lib|band',
      'tx:sure|band',
      'tx:chosen|band',
      'tx:skipped|band',
    ]);
  });

  it('does not repeat the key of a duplicated track', () => {
    const t = track('One');
    const sure: TrackOutcome = { kind: 'sure', pick };
    expect(handledKeysOf([t, t], [sure, sure])).toEqual(['tx:one|band']);
  });
});

describe('findImportedOrigin', () => {
  const id = '0123456789abcdefghijkl';
  const url = `https://open.spotify.com/playlist/${id}`;
  const from = (playlistId: string, sourceUrl: string | null, updatedAt = 1) => ({
    ...origin(playlistId, [], updatedAt),
    sourceUrl,
  });
  const origins = { p1: from('p1', url) };
  const existing = new Set(['p1', 'p2']);

  it.each([
    url,
    `${url}?si=abc123`,
    `https://open.spotify.com/intl-es/playlist/${id}`,
    `spotify:playlist:${id}`,
  ])('finds it from %s', (link) => {
    expect(findImportedOrigin(origins, link, existing)).toEqual(origins.p1);
  });

  it('is null when the playlist is gone', () => {
    expect(findImportedOrigin(origins, url, new Set())).toBeNull();
  });

  it.each([undefined, '', 'https://example.com'])('is null for %j', (link) => {
    expect(findImportedOrigin({ p1: from('p1', null) }, link, existing)).toBeNull();
  });

  it('is null for another playlist', () => {
    const other = 'https://open.spotify.com/playlist/zzzzzzzzzzzzzzzzzzzzzz';
    expect(findImportedOrigin(origins, other, existing)).toBeNull();
  });

  it('returns the most recent one that still exists', () => {
    const many = { p1: from('p1', url, 1), p2: from('p2', url, 5), p3: from('p3', url, 9) };
    expect(findImportedOrigin(many, url, existing)?.playlistId).toBe('p2');
  });
});
