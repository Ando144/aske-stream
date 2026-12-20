import { WORKER_FEATURES } from '@aske/shared/workerFeatures';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/stores/setup', () => ({
  useSetup: { getState: vi.fn(() => ({ config: { home: 'cloudflare' } })) },
}));
vi.mock('../src/api/client', () => ({ api: { health: vi.fn() } }));

import { api } from '../src/api/client';
import { hasNewMissing, useServerUpdate } from '../src/stores/serverUpdate';
import { useSetup } from '../src/stores/setup';

const saved = new Map<string, string>();

beforeEach(() => {
  saved.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => saved.set(k, v),
  });
  useServerUpdate.setState({
    serverVersion: null,
    outdated: false,
    behind: false,
    missing: [],
    detected: [],
    dismissedKey: null,
  });
  vi.mocked(useSetup.getState).mockReturnValue({ config: { home: 'cloudflare' } } as never);
});

describe('serverUpdate', () => {
  it('flags an old server and treats a missing version as 0.0.0', async () => {
    vi.mocked(api.health).mockResolvedValue({ ok: true, version: '0.0.1' });
    await useServerUpdate.getState().check();
    expect(useServerUpdate.getState()).toMatchObject({ serverVersion: '0.0.1', outdated: true });

    vi.mocked(api.health).mockResolvedValue({ ok: true });
    await useServerUpdate.getState().check();
    expect(useServerUpdate.getState().serverVersion).toBe('0.0.0');
    expect(useServerUpdate.getState().missing).toEqual([...WORKER_FEATURES]);
  });

  it('is behind but shows no banner when nothing is missing', async () => {
    vi.mocked(api.health).mockResolvedValue({ ok: true, version: '0.17.0' });
    await useServerUpdate.getState().check();
    expect(useServerUpdate.getState()).toMatchObject({
      behind: true,
      missing: [],
      outdated: false,
    });
  });

  it('does not flag an up-to-date server', async () => {
    vi.mocked(api.health).mockResolvedValue({ ok: true, version: __APP_VERSION__ });
    await useServerUpdate.getState().check();
    expect(useServerUpdate.getState()).toMatchObject({ behind: false, outdated: false });
  });

  it('forgets the version when the storage is not Cloudflare', async () => {
    saved.set('aske:server-version', JSON.stringify('0.1.0'));
    useServerUpdate.setState({ serverVersion: '0.1.0', missing: ['pairing'], outdated: true });
    vi.mocked(useSetup.getState).mockReturnValue({ config: { home: 'device' } } as never);
    vi.mocked(api.health).mockClear();
    await useServerUpdate.getState().check();
    expect(api.health).not.toHaveBeenCalled();
    expect(useServerUpdate.getState()).toMatchObject({
      serverVersion: null,
      missing: [],
      outdated: false,
    });
    expect(saved.get('aske:server-version')).toBe('null');
  });

  it('saves the version and keeps it when the server is unreachable', async () => {
    vi.mocked(api.health).mockResolvedValue({ ok: true, version: '0.9.0' });
    await useServerUpdate.getState().check();
    expect(saved.get('aske:server-version')).toBe(JSON.stringify('0.9.0'));
    vi.mocked(api.health).mockRejectedValue(new Error('offline'));
    await useServerUpdate.getState().check();
    expect(useServerUpdate.getState()).toMatchObject({ serverVersion: '0.9.0', outdated: true });
    expect(saved.get('aske:server-version')).toBe(JSON.stringify('0.9.0'));
  });

  it('dismissing lasts until something more is missing', async () => {
    vi.mocked(api.health).mockResolvedValue({ ok: true, version: '0.16.0' });
    await useServerUpdate.getState().check();
    expect(useServerUpdate.getState().outdated).toBe(true);
    useServerUpdate.getState().dismiss();
    expect(useServerUpdate.getState().outdated).toBe(false);
    expect(saved.get('aske:server-update-dismissed-v2')).toBe(JSON.stringify('audioSites'));
    await useServerUpdate.getState().check();
    expect(useServerUpdate.getState()).toMatchObject({ outdated: false, behind: true });

    useServerUpdate.getState().markOutdated('redownload');
    expect(useServerUpdate.getState().missing).toEqual(['redownload', 'audioSites']);
    expect(useServerUpdate.getState().outdated).toBe(true);
  });

  it('a failure detected while using a feature shows the banner', () => {
    useServerUpdate.setState({ serverVersion: '0.99.0' });
    useServerUpdate.getState().markOutdated('uploadCancels');
    expect(useServerUpdate.getState()).toMatchObject({
      detected: ['uploadCancels'],
      missing: ['uploadCancels'],
      outdated: true,
    });
  });

  it('markOutdated without a feature only sets behind', () => {
    useServerUpdate.getState().markOutdated();
    expect(useServerUpdate.getState()).toMatchObject({ behind: true, missing: [], detected: [] });
  });
});

describe('hasNewMissing', () => {
  it('shows when something is missing and nothing was dismissed', () => {
    expect(hasNewMissing(['pairing'], null)).toBe(true);
    expect(hasNewMissing([], null)).toBe(false);
  });
  it('stays hidden when the list only shrinks or stays equal', () => {
    expect(hasNewMissing(['pairing'], 'pairing,redownload')).toBe(false);
    expect(hasNewMissing(['pairing', 'redownload'], 'pairing,redownload')).toBe(false);
  });
  it('shows again when something new is missing', () => {
    expect(hasNewMissing(['pairing', 'audioSites'], 'pairing,redownload')).toBe(true);
  });
});
