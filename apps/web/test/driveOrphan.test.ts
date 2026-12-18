import { beforeEach, describe, expect, it, vi } from 'vitest';

const upload = vi.fn();
const remove = vi.fn(async (_id: string) => undefined);
const kvSet = vi.fn(async (_k: string, _v: unknown) => undefined);

vi.mock('../src/offline/db', () => ({
  kvGet: async () => ({
    rootId: 'r',
    audioId: 'a',
    coversId: 'c',
    libraryFileId: null,
    remoteVersion: null,
    dirty: false,
    doc: { tracks: { t1: { id: 't1', title: 'S', artist: 'A', audioFileId: 'old' } } },
  }),
  kvSet: (k: string, v: unknown) => kvSet(k, v),
}));
vi.mock('../src/storage/drive/api', async (orig) => ({
  ...(await orig<typeof import('../src/storage/drive/api')>()),
  driveApi: { upload, remove },
}));
vi.mock('../src/storage/drive/auth', () => ({
  getDriveToken: async () => 'token',
  invalidateDriveToken: () => undefined,
}));

const { driveHome } = await import('../src/storage/drive/home');
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));
const meta = { title: 'S', artist: 'A', mime: 'audio/webm' } as never;

beforeEach(() => {
  upload.mockReset().mockResolvedValueOnce({ id: 'audio-1' }).mockResolvedValue({ id: 'cover-1' });
  remove.mockClear();
  kvSet.mockReset().mockRejectedValue(new Error('disk full'));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('Drive uploads whose library change fails', () => {
  it('deletes the audio and cover just uploaded by addTrack', async () => {
    await expect(
      driveHome.addTrack(meta, new Blob(['x']), new Blob(['y']), undefined),
    ).rejects.toThrow('disk full');
    await settle();
    expect(remove.mock.calls.map(([id]) => id).sort()).toEqual(['audio-1', 'cover-1']);
  });

  it('deletes the new audio of replaceAudio and keeps the old one', async () => {
    await expect(driveHome.replaceAudio('t1', new Blob(['x']), 'audio/webm')).rejects.toThrow(
      'disk full',
    );
    await settle();
    expect(remove.mock.calls.map(([id]) => id)).toEqual(['audio-1']);
  });
});
