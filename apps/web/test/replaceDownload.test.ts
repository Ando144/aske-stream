import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const replaceAudio = vi.fn();
const markOutdated = vi.fn();
const upsertTracks = vi.fn();
const saveDeviceFile = vi.fn(async (_kind: string, _id: string, _data: Blob) => undefined);
const existing = {
  id: 't1',
  title: 'Mine',
  artist: 'Me',
  likedAt: 77,
  createdAt: 5,
  hasCover: true,
  source: 'youtube',
  sourceRef: 'v',
  locations: { cloudflare: 't1' },
};
const libraryState = { tracks: { t1: existing } as Record<string, unknown>, upsertTracks };

vi.mock('../src/downloads/errors', () => ({ friendlyError: (e: string) => e }));
vi.mock('../src/stores/library', () => ({ useLibrary: { getState: () => libraryState } }));
vi.mock('../src/stores/offline', () => ({ useOffline: { getState: () => ({ adopt: vi.fn() }) } }));
vi.mock('../src/stores/serverUpdate', () => ({
  useServerUpdate: { getState: () => ({ markOutdated }) },
}));
vi.mock('../src/storage/localExtras', () => ({ putLocalExtra: vi.fn() }));
vi.mock('../src/lib/cover', () => ({ squareJpeg: vi.fn(async () => null) }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { convertFileSrc: (p: string) => p },
  registerPlugin: () => ({}),
}));
vi.mock('../src/storage/drive/home', () => ({ driveHome: {} }));
vi.mock('../src/storage/homes', () => ({
  deviceHome: { addTrack: async (t: unknown) => t },
  fromRemote: (t: object) => ({ ...t, locations: { cloudflare: 't1' }, mime: 'audio/ogg' }),
  newLocalId: () => 'local1',
}));
vi.mock('../src/storage/deviceFiles', () => ({
  deleteDeviceFile: vi.fn(),
  saveDeviceFile,
}));
vi.mock('../src/native/downloader', () => ({
  Downloader: {
    fetchImage: vi.fn(async () => ({ path: '/cover.jpg' })),
    deleteFile: vi.fn(async () => undefined),
  },
}));
vi.mock('../src/api/client', () => ({ api: { replaceAudio }, ApiError: FakeApiError }));
vi.mock('../src/lib/storage', () => ({
  loadValue: (_key: string, fallback: unknown) => fallback,
  savePref: () => undefined,
}));

const { buildJobs } = await import('../src/downloads/jobsStore');
const { saveDownloaded } = await import('../src/downloads/save');

const item = { videoId: 'v', title: 'T', author: 'A', replaceTrackId: 't1' };
const ctx = { existing: [], playlistId: null, sendId: null, keepOffline: false };

describe('buildJobs with replaceTrackId', () => {
  it('queues the song instead of skipping it, keeping the field', () => {
    const [job] = buildJobs([item], ctx);
    expect(job).toMatchObject({ status: 'queued', replaceTrackId: 't1', trackId: 't1' });
  });

  it('behaves as usual when the song is gone', () => {
    const [job] = buildJobs([{ ...item, videoId: 'other', replaceTrackId: 'gone' }], ctx);
    expect(job?.replaceTrackId).toBeUndefined();
    expect(job?.status).toBe('queued');
  });
});

describe('saving a replacement', () => {
  const job = {
    id: 'j',
    videoId: 'v',
    title: 'T',
    author: 'A',
    keepOffline: false,
    replaceTrackId: 't1',
  };
  const file = {
    path: '/a.webm',
    bytes: 10,
    ext: 'webm',
    info: { id: 'v', title: 'New title', duration: 100 },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('audio')),
    );
    vi.stubGlobal('navigator', { onLine: true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the id, like and title of the existing song', async () => {
    replaceAudio.mockResolvedValueOnce({ ...existing, title: 'Server', sizeBytes: 5 });
    const outcome = await saveDownloaded(job as never, file, 'cloudflare');
    expect(replaceAudio).toHaveBeenCalledWith('t1', expect.any(FormData), expect.anything());
    expect(outcome).toMatchObject({
      kind: 'saved',
      track: { id: 't1', title: 'Mine', likedAt: 77, createdAt: 5 },
    });
  });

  it('writes over the same device file', async () => {
    await saveDownloaded(job as never, file, 'device');
    expect(saveDeviceFile).toHaveBeenCalledWith('audio', 't1', expect.anything());
  });

  it('marks the server as outdated when the Worker does not know the endpoint', async () => {
    replaceAudio.mockRejectedValueOnce(new FakeApiError(404, 'server_outdated', 'old'));
    await expect(saveDownloaded(job as never, file, 'cloudflare')).rejects.toMatchObject({
      code: 'server_outdated',
    });
    expect(markOutdated).toHaveBeenCalledOnce();
    expect(markOutdated).toHaveBeenCalledWith('redownload');
  });
});
