import { describe, expect, it } from 'vitest';
import type { Playlist, Station } from '@aske/shared';
import { backupFileName, buildBackup, parseBackup, serializeBackup } from '../src/backup/format';
import { BACKUP_MAX_CHARS } from '../src/backup/types';
import type { LocalTrack } from '../src/storage/types';

const track = (id: string, over: Partial<LocalTrack> = {}): LocalTrack => ({
  id,
  title: `T${id}`,
  artist: `A${id}`,
  album: '',
  durationMs: 1000,
  sizeBytes: 1,
  bitrateKbps: null,
  hasCover: false,
  kind: 'music',
  source: 'youtube',
  sourceRef: `abcdefghi${id.padStart(2, '0')}`,
  likedAt: null,
  createdAt: 1,
  locations: { device: true },
  mime: 'audio/ogg',
  ...over,
});
const playlist = (id: string, name: string, trackIds: string[], over: Partial<Playlist> = {}) =>
  ({ id, name, description: '', trackIds, createdAt: 1, updatedAt: 1, ...over }) as Playlist;
const station = (over: Partial<Station> = {}): Station => ({
  id: 's1',
  rbUuid: null,
  name: 'Radio',
  streamUrl: 'https://r.example/live',
  homepage: '',
  favicon: '',
  countryCode: 'ES',
  tags: ['pop'],
  codec: 'mp3',
  bitrate: 128,
  hls: false,
  isCustom: true,
  likedAt: 5,
  createdAt: 1,
  ...over,
});

const input = () => ({
  tracks: [
    track('1', { likedAt: 9, album: 'Alb' }),
    track('2', { source: 'file', sourceRef: null, kind: 'podcast' }),
  ],
  playlists: [playlist('p1', 'Mix', ['2', 'zz', '1'], { folderId: 'f1', hiddenFromLibrary: true })],
  folders: [{ id: 'f1', name: 'Carpeta', createdAt: 1, updatedAt: 1 }],
  stations: [station()],
  now: 123,
});

describe('backup format', () => {
  it('round-trips', () => {
    const file = buildBackup(input());
    const parsed = parseBackup(serializeBackup(file));
    expect(parsed).toEqual({ ok: true, file });
    expect(file.songs[1]).toEqual({ title: 'T2', artist: 'A2', kind: 'podcast', durationMs: 1000 });
    expect(file.playlists[0]).toEqual({
      name: 'Mix',
      folder: 'Carpeta',
      hidden: true,
      songs: [1, 0],
    });
  });

  it('keeps the photo of a station there and back', () => {
    const favicon = `data:image/jpeg;base64,${'A'.repeat(5000)}`;
    const file = buildBackup({ ...input(), stations: [station({ favicon })] });
    expect(parseBackup(serializeBackup(file))).toEqual({ ok: true, file });
    expect(file.stations[0]?.favicon).toBe(favicon);
  });

  it('drops a station image that is not allowed, and keeps the station', () => {
    const bad = ['data:text/html;base64,PGI+', `data:image/jpeg;base64,${'A'.repeat(40_000)}`];
    for (const favicon of bad) {
      const file = buildBackup({ ...input(), stations: [station({ favicon })] });
      const parsed = parseBackup(serializeBackup(file));
      expect(parsed.ok && parsed.file.stations[0]).toMatchObject({ name: 'Radio' });
      expect(parsed.ok && parsed.file.stations[0]?.favicon).toBeUndefined();
    }
  });

  it('rejects bad files with a reason', () => {
    const good = buildBackup(input());
    expect(parseBackup('{nope')).toEqual({ ok: false, reason: 'not_json' });
    expect(parseBackup('{"app":"x"}')).toEqual({ ok: false, reason: 'not_backup' });
    expect(parseBackup('[]')).toEqual({ ok: false, reason: 'not_backup' });
    expect(parseBackup(JSON.stringify({ ...good, version: 2 }))).toEqual({
      ok: false,
      reason: 'newer_version',
    });
    expect(parseBackup(' '.repeat(BACKUP_MAX_CHARS + 1))).toEqual({
      ok: false,
      reason: 'too_big',
    });
  });

  it('sanitizes content', () => {
    const good = buildBackup(input());
    const dirty = {
      ...good,
      songs: [
        { title: 'x'.repeat(500), artist: 'a', videoId: 'bad id' },
        { title: '  ', artist: 'dropped' },
        { title: 'Keep', artist: 'k', videoId: 'abcdefghijk' },
      ],
      playlists: [
        { name: 'N'.repeat(300), songs: [0, 0, 1, 2, 99, -1, 'x'] },
        { name: '', songs: [0] },
      ],
      stations: [
        { name: 'bad', streamUrl: 'javascript:alert(1)', liked: false },
        { name: 'ok', streamUrl: 'http://a/b', homepage: 'javascript:x', liked: true },
      ],
    };
    const parsed = parseBackup(JSON.stringify(dirty));
    if (!parsed.ok) throw new Error('expected ok');
    const f = parsed.file;
    expect(f.songs).toHaveLength(2);
    expect(f.songs[0]!.title).toHaveLength(300);
    expect(f.songs[0]!.videoId).toBeUndefined();
    expect(f.playlists).toHaveLength(1);
    expect(f.playlists[0]!.name).toHaveLength(120);
    expect(f.playlists[0]!.songs).toEqual([0, 1]);
    expect(f.stations).toEqual([{ name: 'ok', streamUrl: 'http://a/b', liked: true }]);
  });

  it('names the file by date', () => {
    expect(backupFileName(new Date('2026-12-18T10:00:00Z'))).toBe(
      'aske-stream-backup-2026-12-18.json',
    );
  });
});
