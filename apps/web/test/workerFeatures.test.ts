import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/stores/setup', () => ({
  useSetup: { getState: vi.fn(() => ({ config: { home: 'cloudflare' } })) },
}));
vi.mock('../src/api/client', () => ({ api: { health: vi.fn() } }));

import { useServerUpdate } from '../src/stores/serverUpdate';
import { useSetup } from '../src/stores/setup';
import { canUseWorkerFeature } from '../src/stores/workerFeatures';

function setHome(home: string) {
  vi.mocked(useSetup.getState).mockReturnValue({ config: { home } } as never);
}

beforeEach(() => {
  useServerUpdate.setState({ serverVersion: null, detected: [] });
  setHome('cloudflare');
});

describe('canUseWorkerFeature', () => {
  it('is true when the version is unknown', () => {
    expect(canUseWorkerFeature('audioSites')).toBe(true);
  });

  it('is false when an old Worker lacks the feature', () => {
    useServerUpdate.setState({ serverVersion: '0.9.0' });
    expect(canUseWorkerFeature('searchMore')).toBe(false);
    expect(canUseWorkerFeature('pairing')).toBe(true);
  });

  it('is false for a feature detected at runtime', () => {
    useServerUpdate.setState({ serverVersion: '0.18.0', detected: ['redownload'] });
    expect(canUseWorkerFeature('redownload')).toBe(false);
  });

  it('is true on device and Drive homes even with an old saved Worker', () => {
    useServerUpdate.setState({ serverVersion: '0.1.0' });
    setHome('device');
    expect(canUseWorkerFeature('searchMore')).toBe(true);
    setHome('drive');
    expect(canUseWorkerFeature('audioSites')).toBe(true);
  });
});
