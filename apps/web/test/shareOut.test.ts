import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shareOut } from '../src/share/shareOut';

const platform = vi.hoisted(() => ({ isNative: false }));
const shareText = vi.hoisted(() => vi.fn());

vi.mock('../src/native/platform', () => platform);
vi.mock('../src/native/askeNative', () => ({ AskeNative: { shareText } }));

const content = { text: 'Listen', url: 'https://example.com/a' };
const writeText = vi.fn();

function stubNavigator(share?: () => Promise<void>) {
  vi.stubGlobal('navigator', { share, clipboard: { writeText } });
}

beforeEach(() => {
  platform.isNative = false;
  shareText.mockReset().mockResolvedValue(undefined);
  writeText.mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('shareOut', () => {
  it('opens the Android share menu with the text and the link', async () => {
    platform.isNative = true;
    stubNavigator();
    await expect(shareOut(content)).resolves.toBe('shared');
    expect(shareText).toHaveBeenCalledWith({ text: 'Listen https://example.com/a' });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link when the Android menu cannot open', async () => {
    platform.isNative = true;
    shareText.mockRejectedValue(new Error('share_failed'));
    stubNavigator();
    await expect(shareOut(content)).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(content.url);
  });

  it('uses the browser share menu on the web', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubNavigator(share);
    await expect(shareOut(content)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith(content);
  });

  it('does nothing else when the user closes the menu', async () => {
    stubNavigator(() => Promise.reject(new DOMException('closed', 'AbortError')));
    await expect(shareOut(content)).resolves.toBe('dismissed');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link when the browser menu fails', async () => {
    stubNavigator(() => Promise.reject(new DOMException('no', 'NotAllowedError')));
    await expect(shareOut(content)).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(content.url);
  });

  it('copies the link without a share menu', async () => {
    stubNavigator();
    await expect(shareOut(content)).resolves.toBe('copied');
  });

  it('throws when the link cannot be copied either', async () => {
    stubNavigator();
    writeText.mockRejectedValue(new Error('denied'));
    await expect(shareOut(content)).rejects.toThrow('denied');
  });
});
