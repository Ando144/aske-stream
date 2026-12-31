import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shareImage } from '../src/share/shareImage';

const platform = vi.hoisted(() => ({ isNative: false }));
const native = vi.hoisted(() => vi.fn());

vi.mock('../src/native/platform', () => platform);
vi.mock('../src/native/askeNative', () => ({ AskeNative: { shareImage: native } }));

const blob = new Blob(['png'], { type: 'image/png' });
const link = { href: '', download: '', click: vi.fn() };

function stubNavigator(share?: () => Promise<void>, canShare = true) {
  vi.stubGlobal('navigator', { share, canShare: share ? () => canShare : undefined });
}

beforeEach(() => {
  platform.isNative = false;
  native.mockReset().mockResolvedValue(undefined);
  link.click.mockReset();
  vi.stubGlobal('document', { createElement: () => link });
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:poster');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('shareImage', () => {
  it('hands the picture to the Android plugin as base64', async () => {
    platform.isNative = true;
    await expect(shareImage(blob, 'a.png')).resolves.toBe('shared');
    expect(native).toHaveBeenCalledWith({ base64: btoa('png'), fileName: 'a.png' });
  });

  it('lets the Android failure reach the caller', async () => {
    platform.isNative = true;
    native.mockRejectedValue(new Error('share_failed'));
    await expect(shareImage(blob, 'a.png')).rejects.toThrow('share_failed');
  });

  it('opens the browser share menu with the file', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubNavigator(share);
    await expect(shareImage(blob, 'a.png')).resolves.toBe('shared');
    const [{ files }] = share.mock.calls[0]!;
    expect(files[0].name).toBe('a.png');
    expect(link.click).not.toHaveBeenCalled();
  });

  it('does nothing else when the menu is closed', async () => {
    stubNavigator(() => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })));
    await expect(shareImage(blob, 'a.png')).resolves.toBe('dismissed');
    expect(link.click).not.toHaveBeenCalled();
  });

  it.each([
    ['there is no share menu', undefined, true],
    ['the browser cannot share files', () => Promise.resolve(), false],
    ['the menu fails', () => Promise.reject(new Error('nope')), true],
  ])('downloads when %s', async (_, share, canShare) => {
    stubNavigator(share, canShare);
    await expect(shareImage(blob, 'a.png')).resolves.toBe('downloaded');
    expect(link.download).toBe('a.png');
    expect(link.click).toHaveBeenCalled();
  });
});
