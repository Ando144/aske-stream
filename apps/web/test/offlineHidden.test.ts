import { describe, expect, it, vi } from 'vitest';
import type { Playlist } from '@aske/shared';
import type { LocalTrack } from '../src/storage/types';
import type { OfflineEntry } from '../src/offline/planner';

vi.mock('../src/offline/db', () => ({ getDb: vi.fn() }));
vi.mock('../src/stores/library', () => ({ useLibrary: { getState: () => ({}) } }));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/offline/audioCache', () => ({}));
vi.mock('../src/storage/drive/home', () => ({ driveAudio: vi.fn() }));

import { rotationCandidates } from '../src/stores/offline';
import { planRotation } from '../src/offline/planner';

const track = (id: string): LocalTrack =>
  ({ id, durationMs: 60_000, locations: { cloudflare: id } }) as unknown as LocalTrack;
const playlist = (id: string, trackIds: string[], hidden: boolean): Playlist => ({
  id,
  name: id,
  description: '',
  trackIds,
  createdAt: 1,
  updatedAt: 1,
  hiddenFromLibrary: hidden,
});
const lib = {
  order: ['shown', 'hid'],
  tracks: { shown: track('shown'), hid: track('hid') },
  playlists: [playlist('a', ['shown'], false), playlist('h', ['hid'], true)],
};
const plan = (tracks: { id: string; durationMs: number }[], entries: OfflineEntry[]) =>
  planRotation({
    entries,
    tracks,
    quotaMs: 3_600_000,
    rotateAfterMs: 86_400_000,
    autoFill: true,
    now: 1_000_000,
    recentlyEvicted: new Map(),
    cooldownMs: 1000,
    protectedIds: new Set(),
    random: () => 0.5,
  });
const entry = (trackId: string, mode: OfflineEntry['mode']): OfflineEntry => ({
  trackId,
  mode,
  durationMs: 60_000,
  sizeBytes: 1,
  downloadedAt: 1,
  listenedAt: null,
});

describe('offline rotation and hidden playlists', () => {
  it('does not download a song that only lives in a hidden playlist', () => {
    const result = plan(rotationCandidates(lib as never, {}), []);
    expect(result.download).toEqual(['shown']);
  });

  it('keeps a hidden song the user pinned by hand', () => {
    const entries = { hid: entry('hid', 'pinned') };
    const result = plan(rotationCandidates(lib as never, entries), Object.values(entries));
    expect(result.removeNow).toEqual([]);
  });
});
