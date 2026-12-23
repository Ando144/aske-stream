import { beforeEach, describe, expect, it, vi } from 'vitest';

const appInfo = vi.hoisted(() => vi.fn());
vi.mock('../src/native/platform', async (original) => ({
  ...(await original<object>()),
  isNative: true,
}));
vi.mock('../src/native/askeNative', () => ({
  AskeNative: { appInfo, addListener: vi.fn(async () => ({ remove: vi.fn() })) },
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));

import { toast } from '../src/stores/ui';
import { useUpdater } from '../src/stores/updater';

const release = {
  tag_name: 'v0.22.0',
  assets: [{ name: 'a.apk', browser_download_url: 'https://github.com/x/a.apk', size: 1 }],
};

async function checkOn(androidVersion: string) {
  appInfo.mockResolvedValue({ version: '0.21.1', androidVersion, abis: ['arm64-v8a'] });
  await useUpdater.getState().init();
  await useUpdater.getState().check(false);
  return useUpdater.getState();
}

beforeEach(() => {
  vi.mocked(toast).mockClear();
  const saved = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => saved.set(k, v),
  });
  vi.stubGlobal('document', { addEventListener: vi.fn(), visibilityState: 'visible' });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => release })),
  );
  // A recent check keeps init() from starting its own.
  useUpdater.setState({ status: 'idle', latest: null, android: null, lastCheck: Date.now() });
});

describe('updates on an old Android', () => {
  it('explains it instead of offering or announcing the update', async () => {
    const state = await checkOn('7.1.2');
    expect(state.status).toBe('unsupported');
    expect(state.android).toEqual({ min: 8, current: '7.1.2' });
    expect(toast).not.toHaveBeenCalled();
  });

  it('offers and announces it on Android 8', async () => {
    expect((await checkOn('8.0.0')).status).toBe('available');
    expect(toast).toHaveBeenCalledOnce();
  });
});
