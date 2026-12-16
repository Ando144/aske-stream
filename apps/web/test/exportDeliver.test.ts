import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deliverTextFile, EXPORT_MAX_CHARS } from '../src/export/deliver';

const mocks = vi.hoisted(() => ({ native: false, saveTextFile: vi.fn() }));

vi.mock('../src/native/platform', () => ({
  get isNative() {
    return mocks.native;
  },
}));
vi.mock('../src/native/askeNative', () => ({
  AskeNative: { saveTextFile: mocks.saveTextFile },
}));

const file = { fileName: 'Road trip.csv', mimeType: 'text/csv', text: '"a"\r\n' };
const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
const appendChild = vi.fn();
const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:fake');
const revokeObjectURL = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  mocks.native = false;
  vi.stubGlobal('document', { createElement: () => link, body: { appendChild } });
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = createObjectURL as typeof URL.createObjectURL;
      static override revokeObjectURL = revokeObjectURL;
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('deliverTextFile', () => {
  it('downloads through a link in the browser and revokes the URL later', async () => {
    await expect(deliverTextFile(file)).resolves.toEqual({
      where: 'browser',
      fileName: file.fileName,
    });
    expect(appendChild).toHaveBeenCalledWith(link);
    expect(link).toMatchObject({ href: 'blob:fake', download: file.fileName });
    expect(link.click).toHaveBeenCalledOnce();
    expect(link.remove).toHaveBeenCalledOnce();
    const blob = createObjectURL.mock.calls[0]![0];
    expect(blob.type).toBe('text/csv;charset=utf-8');
    await expect(blob.text()).resolves.toBe(file.text);
    vi.advanceTimersByTime(59_999);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake');
    expect(mocks.saveTextFile).not.toHaveBeenCalled();
  });

  it('calls the native plugin on Android and returns its result', async () => {
    mocks.native = true;
    const saved = { where: 'downloads', fileName: 'Road trip (1).csv' };
    mocks.saveTextFile.mockResolvedValue(saved);
    await expect(deliverTextFile(file)).resolves.toEqual(saved);
    expect(mocks.saveTextFile).toHaveBeenCalledWith(file);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('propagates a native failure', async () => {
    mocks.native = true;
    mocks.saveTextFile.mockRejectedValue(new Error('Could not save the file'));
    await expect(deliverTextFile(file)).rejects.toThrow('Could not save the file');
  });

  it.each([false, true])(
    'rejects an oversized text without doing anything (native: %s)',
    async (native) => {
      mocks.native = native;
      const text = 'a'.repeat(EXPORT_MAX_CHARS + 1);
      await expect(deliverTextFile({ ...file, text })).rejects.toThrow('too_big');
      expect(createObjectURL).not.toHaveBeenCalled();
      expect(mocks.saveTextFile).not.toHaveBeenCalled();
    },
  );
});
