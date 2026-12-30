import { describe, expect, it } from 'vitest';
import type { JobStatus } from '../src/downloads/types';
import { keepStatusOf, playingPlaylistId } from '../src/similar/keepStatus';

const status = (jobs: JobStatus[], over: { saved?: boolean; sending?: boolean } = {}) =>
  keepStatusOf({
    videoId: 'v',
    saved: false,
    sending: false,
    jobs: jobs.map((s) => ({ videoId: 'v', status: s })),
    ...over,
  });

describe('keepStatusOf', () => {
  it('is none without anything', () => {
    expect(status([])).toBe('none');
    const other = [{ videoId: 'w', status: 'queued' as const }];
    expect(keepStatusOf({ videoId: 'v', saved: false, sending: false, jobs: other })).toBe('none');
  });

  it('is saving while queued, downloading, downloaded or being saved', () => {
    for (const s of ['queued', 'downloading', 'downloaded', 'saving'] as const)
      expect(status([s])).toBe('saving');
    expect(status([], { sending: true })).toBe('saving');
  });

  it('is saved once the library has it', () => {
    expect(status(['queued'], { saved: true, sending: true })).toBe('saved');
  });

  it('goes back to none after an error or a cancel', () => {
    expect(status(['error'])).toBe('none');
    expect(status(['canceled'])).toBe('none');
  });
});

describe('playingPlaylistId', () => {
  const playlists = [{ id: 'p1' }];

  it('reads the playlist from the path when it still exists', () => {
    expect(playingPlaylistId({ label: 'P', path: '/playlist/p1' }, playlists)).toBe('p1');
  });

  it('is null for other lists and deleted playlists', () => {
    expect(playingPlaylistId(null, playlists)).toBeNull();
    expect(playingPlaylistId({ label: 'L' }, playlists)).toBeNull();
    expect(playingPlaylistId({ label: 'L', path: '/liked' }, playlists)).toBeNull();
    expect(playingPlaylistId({ label: 'X', path: '/playlist/gone' }, playlists)).toBeNull();
  });
});
