import { describe, expect, it } from 'vitest';
import type { Playlist } from '@aske/shared';
import { buildRestorePlan } from '../src/backup/restorePlan';
import type { BackupFile, BackupSong } from '../src/backup/types';
import type { LocalTrack } from '../src/storage/types';

const vid = (n: number) => `abcdefghi${String(n).padStart(2, '0')}`;
const track = (id: string, over: Partial<LocalTrack> = {}): LocalTrack => ({
  id,
  title: `T${id}`,
  artist: `A${id}`,
  album: '',
  durationMs: 1,
  sizeBytes: 1,
  bitrateKbps: null,
  hasCover: false,
  kind: 'music',
  source: 'youtube',
  sourceRef: vid(Number(id)),
  likedAt: null,
  createdAt: 1,
  locations: { device: true },
  mime: 'audio/ogg',
  ...over,
});
const playlist = (id: string, name: string, trackIds: string[]): Playlist => ({
  id,
  name,
  description: '',
  trackIds,
  createdAt: 1,
  updatedAt: 1,
});
const yt = (n: number, over: Partial<BackupSong> = {}): BackupSong => ({
  title: `T${n}`,
  artist: `A${n}`,
  videoId: vid(n),
  ...over,
});
const backup = (over: Partial<BackupFile>): BackupFile => ({
  app: 'aske-stream',
  kind: 'library-backup',
  version: 1,
  createdAt: 1,
  songs: [],
  playlists: [],
  stations: [],
  ...over,
});
const emptyLib = { tracks: [], playlists: [], folders: [], stations: [] };

describe('buildRestorePlan', () => {
  it('merges into a same-named playlist without duplicating', () => {
    const lib = {
      ...emptyLib,
      tracks: [track('1'), track('2')],
      playlists: [playlist('p', 'mix', ['1'])],
    };
    const plan = buildRestorePlan(
      backup({ songs: [yt(1), yt(2)], playlists: [{ name: ' MIX ', songs: [0, 1] }] }),
      lib,
    );
    expect(plan.playlists[0]).toMatchObject({ existingId: 'p', addTrackIds: ['2'] });
    expect(plan.counts).toMatchObject({ playlistsMerged: 1, playlistsNew: 0, songsPresent: 2 });
  });

  it('lists a missing YouTube song once, keeping playlist order', () => {
    const lib = { ...emptyLib, tracks: [track('1')] };
    const plan = buildRestorePlan(
      backup({
        songs: [yt(1), yt(2, { liked: true })],
        playlists: [
          { name: 'A', songs: [1, 0] },
          { name: 'B', songs: [1] },
          { name: 'C', songs: [0] },
        ],
      }),
      lib,
    );
    expect(plan.pending).toEqual([{ videoId: vid(2), title: 'T2', artist: 'A2', liked: true }]);
    expect(plan.pendingPlaylists.map((p) => p.name)).toEqual(['A', 'B']);
    expect(plan.pendingPlaylists[0]!.items.map((i) => i.videoId)).toEqual([vid(2), vid(1)]);
  });

  it('marks missing files as lost and reuses ones already here', () => {
    const lib = {
      ...emptyLib,
      tracks: [track('5', { source: 'file', sourceRef: null, title: 'Mi Canción', artist: 'Yo' })],
    };
    const plan = buildRestorePlan(
      backup({
        songs: [
          { title: 'mi cancion', artist: 'YO' },
          { title: 'Perdida', artist: 'X' },
          { title: 'Perdida', artist: 'x' },
        ],
        playlists: [{ name: 'L', songs: [0, 1, 2] }],
      }),
      lib,
    );
    expect(plan.lost).toEqual([{ title: 'Perdida', artist: 'X' }]);
    expect(plan.pending).toEqual([]);
    expect(plan.playlists[0]!.addTrackIds).toEqual(['5']);
    expect(plan.counts.songsLost).toBe(1);
  });

  it('respects the 1000 limit and counts overflow', () => {
    const ids = Array.from({ length: 1002 }, (_, i) => String(i + 1));
    const tracks = ids.map((id) => track(id, { sourceRef: `v${id.padStart(10, '0')}` }));
    const songs = ids.map((id) => ({
      title: `T${id}`,
      artist: `A${id}`,
      videoId: `v${id.padStart(10, '0')}`,
    }));
    const plan = buildRestorePlan(
      backup({ songs, playlists: [{ name: 'Big', songs: songs.map((_, i) => i) }] }),
      { ...emptyLib, tracks },
    );
    expect(plan.playlists[0]!.addTrackIds).toHaveLength(1000);
    expect(plan.counts.overflow).toBe(2);
  });

  it('plans folders, stations and likes without removing anything', () => {
    const lib = {
      ...emptyLib,
      tracks: [track('1'), track('2', { likedAt: 3 })],
      folders: [{ id: 'f', name: 'Rock', createdAt: 1, updatedAt: 1 }],
      stations: [
        {
          id: 's',
          rbUuid: null,
          name: 'Old',
          streamUrl: 'https://old',
          homepage: '',
          favicon: '',
          countryCode: '',
          tags: [],
          codec: '',
          bitrate: 0,
          hls: false,
          isCustom: true,
          likedAt: null,
          createdAt: 1,
        },
      ],
    };
    const plan = buildRestorePlan(
      backup({
        songs: [yt(1, { liked: true }), yt(2, { liked: true })],
        playlists: [
          { name: 'X', folder: 'rock', songs: [0] },
          { name: 'Y', folder: 'Jazz', songs: [] },
        ],
        stations: [
          { name: 'Old', streamUrl: 'https://old', liked: false },
          { name: 'New', streamUrl: 'https://new', liked: true },
        ],
      }),
      lib,
    );
    expect(plan.folders).toEqual(['Jazz']);
    expect(plan.likeTrackIds).toEqual(['1']);
    expect(plan.stations.map((s) => s.streamUrl)).toEqual(['https://new']);
  });
});
