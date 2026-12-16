import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Playlist } from '@aske/shared';

vi.mock('../src/offline/db', () => ({
  getDb: vi.fn(),
  kvGet: vi.fn(),
  kvSet: vi.fn(async () => undefined),
}));
vi.mock('../src/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api/client')>();
  return { ...actual, api: { updatePlaylist: vi.fn() } };
});
vi.mock('../src/stores/setup', async () => {
  const { cloudflareHome } = await import('../src/storage/homes');
  return { getHome: () => cloudflareHome };
});
const markOutdated = vi.fn();
vi.mock('../src/stores/serverUpdate', () => ({
  useServerUpdate: { getState: () => ({ markOutdated }) },
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/stores/libraryCache', () => ({ persist: vi.fn(async () => undefined) }));
vi.mock('../src/stores/libraryTrackActions', () => ({ createTrackActions: () => ({}) }));

import { ApiError, api } from '../src/api/client';
import { kvGet, getDb } from '../src/offline/db';
import { cloudflareHome, deviceHome } from '../src/storage/homes';
import { emptyDoc, mergeDocs, parseDoc } from '../src/storage/drive/doc';
import { driveHome } from '../src/storage/drive/home';
import { useLibrary } from '../src/stores/library';

const pl: Playlist = {
  id: 'p1',
  name: 'Sleep',
  description: '',
  trackIds: [],
  createdAt: 1,
  updatedAt: 1,
};
const oldWorker = () => new ApiError(400, 'validation_error', 'Invalid input');

beforeEach(() => {
  vi.clearAllMocks();
  useLibrary.setState({ playlists: [pl] });
});

describe('cloudflare', () => {
  it('sends the flag in a PATCH', async () => {
    vi.mocked(api.updatePlaylist).mockResolvedValue({ ...pl, hiddenFromLibrary: true });
    await cloudflareHome.setPlaylistHidden('p1', true);
    expect(api.updatePlaylist).toHaveBeenCalledWith('p1', { hiddenFromLibrary: true });
  });

  it('maps the 400 of an old Worker to cloudflare_outdated', async () => {
    vi.mocked(api.updatePlaylist).mockRejectedValue(oldWorker());
    await expect(cloudflareHome.setPlaylistHidden('p1', true)).rejects.toThrow(
      'cloudflare_outdated',
    );
  });
});

describe('store', () => {
  it('applies the change at once', async () => {
    vi.mocked(api.updatePlaylist).mockResolvedValue({ ...pl, hiddenFromLibrary: true });
    const done = useLibrary.getState().setPlaylistHidden('p1', true);
    expect(useLibrary.getState().playlists[0]!.hiddenFromLibrary).toBe(true);
    await done;
    expect(useLibrary.getState().playlists[0]!.hiddenFromLibrary).toBe(true);
  });

  it('reverts and flags the server as outdated when the Worker is old', async () => {
    vi.mocked(api.updatePlaylist).mockRejectedValue(oldWorker());
    await useLibrary.getState().setPlaylistHidden('p1', true);
    expect(useLibrary.getState().playlists).toEqual([pl]);
    expect(markOutdated).toHaveBeenCalledOnce();
  });
});

describe('device', () => {
  it('stores the flag with the playlist', async () => {
    const put = vi.fn();
    vi.mocked(getDb).mockResolvedValue({ get: async () => pl, put } as never);
    const saved = await deviceHome.setPlaylistHidden('p1', true);
    expect(saved.hiddenFromLibrary).toBe(true);
    expect(put).toHaveBeenCalledWith('playlists', saved);
  });
});

describe('Drive', () => {
  it('bumps updatedAt and the flag survives parseDoc and a merge', async () => {
    vi.mocked(kvGet).mockResolvedValue({
      doc: { ...emptyDoc(), playlists: { p1: pl } },
    } as never);
    const saved = await driveHome.setPlaylistHidden('p1', true);
    expect(saved.hiddenFromLibrary).toBe(true);
    expect(saved.updatedAt).toBeGreaterThan(pl.updatedAt);
    const local = { ...emptyDoc(), playlists: { p1: saved } };
    const stale = { ...emptyDoc(), playlists: { p1: pl } };
    const parsed = parseDoc(JSON.stringify(local));
    expect(mergeDocs(stale, parsed).playlists.p1!.hiddenFromLibrary).toBe(true);
    expect(mergeDocs(parsed, stale).playlists.p1!.hiddenFromLibrary).toBe(true);
  });
});
