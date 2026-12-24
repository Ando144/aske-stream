import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRIORITY } from '../src/downloads/types';
import type { EphemeralTrack } from '../src/similar/types';

const Downloader = {
  init: vi.fn(),
  queue: vi.fn(),
  ack: vi.fn(),
};
const readNativeFile = vi.fn();
const saveDeviceFile = vi.fn();
const deleteDeviceFile = vi.fn();

vi.mock('../src/native/downloader', () => ({ Downloader }));
vi.mock('../src/downloads/save', () => ({ readNativeFile }));
vi.mock('../src/storage/deviceFiles', () => ({ saveDeviceFile, deleteDeviceFile }));
vi.mock('../src/downloads/notifier', () => ({
  createDownloadNotifier: () => ({ templates: () => ({ progress: 'p' }) }),
}));

const { downloadSuggestion, applySuggestionResult, deleteSuggestionFiles } =
  await import('../src/similar/download');

const track = (title = 'Song'): EphemeralTrack =>
  ({ id: 'sg-V1', title, suggestion: { videoId: 'V1' } }) as EphemeralTrack;

beforeEach(() => {
  for (const f of [...Object.values(Downloader), readNativeFile, saveDeviceFile, deleteDeviceFile])
    f.mockReset();
  Downloader.init.mockResolvedValue(undefined);
  Downloader.queue.mockResolvedValue(undefined);
  Downloader.ack.mockResolvedValue(undefined);
  saveDeviceFile.mockResolvedValue(undefined);
  deleteDeviceFile.mockResolvedValue(undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('downloadSuggestion', () => {
  it('queues one job whose id is the suggestion id', async () => {
    await downloadSuggestion(track(), PRIORITY.soon);
    expect(Downloader.queue).toHaveBeenCalledWith({
      jobs: [{ jobId: 'sg-V1', videoId: 'V1', title: 'Song', priority: 2 }],
      texts: { progress: 'p' },
    });
  });

  it('cuts titles to 200 characters', async () => {
    await downloadSuggestion(track('x'.repeat(500)), PRIORITY.soon);
    expect(Downloader.queue.mock.calls[0]![0].jobs[0].title).toHaveLength(200);
  });

  it('does not start the engine again once it started (earlier tests already did)', async () => {
    await downloadSuggestion(track(), PRIORITY.soon);
    await downloadSuggestion(track(), PRIORITY.soon);
    expect(Downloader.init).not.toHaveBeenCalled();
  });
});

describe('applySuggestionResult', () => {
  const ok = { jobId: 'sg-V1', ok: true, path: '/p/a.webm', ext: 'webm', bytes: 123 };

  it('stores the audio and reports it as on the device', async () => {
    const blob = new Blob(['abc']);
    readNativeFile.mockResolvedValue(blob);
    const patch = await applySuggestionResult({ ...ok, info: { duration: 12.5 } } as never);
    expect(saveDeviceFile).toHaveBeenCalledWith('audio', 'sg-V1', blob);
    expect(patch).toEqual({
      locations: { device: true },
      mime: 'audio/webm',
      sizeBytes: 123,
      durationMs: 12_500,
    });
    expect(Downloader.ack).toHaveBeenCalledWith({ jobId: 'sg-V1' });
  });

  it.each([
    ['m4a', 'audio/mp4'],
    ['opus', 'audio/ogg'],
  ])('maps the extension %s to %s', async (ext, mime) => {
    readNativeFile.mockResolvedValue(new Blob(['abc']));
    const patch = await applySuggestionResult({ ...ok, ext, bytes: undefined } as never);
    expect(patch).toMatchObject({ mime, sizeBytes: 3, durationMs: 0 });
  });

  it('fails without reading when the job did not succeed, and still acks', async () => {
    const patch = await applySuggestionResult({ jobId: 'sg-V1', ok: false } as never);
    expect(patch).toEqual({ failed: true });
    expect(readNativeFile).not.toHaveBeenCalled();
    expect(Downloader.ack).toHaveBeenCalled();
  });

  it('fails, cleans up and acks when storing throws', async () => {
    readNativeFile.mockRejectedValue(new Error('disk'));
    expect(await applySuggestionResult(ok as never)).toEqual({ failed: true });
    expect(deleteDeviceFile).toHaveBeenCalledWith('audio', 'sg-V1');
    expect(Downloader.ack).toHaveBeenCalled();
  });

  it('does not throw if the ack fails', async () => {
    readNativeFile.mockResolvedValue(new Blob(['a']));
    Downloader.ack.mockRejectedValue(new Error('x'));
    await expect(applySuggestionResult(ok as never)).resolves.toMatchObject({ mime: 'audio/webm' });
  });
});

describe('deleteSuggestionFiles', () => {
  it('deletes the stored audio', async () => {
    await deleteSuggestionFiles('sg-V1');
    expect(deleteDeviceFile).toHaveBeenCalledWith('audio', 'sg-V1');
  });

  it('never throws', async () => {
    deleteDeviceFile.mockRejectedValue(new Error('x'));
    await expect(deleteSuggestionFiles('sg-V1')).resolves.toBeUndefined();
  });
});
