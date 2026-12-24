import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  wifi: true as boolean | undefined,
  mobileData: false,
  suggestions: vi.fn(),
  own: vi.fn(),
}));

vi.mock('../src/lib/power', async (original) => ({
  ...(await original<typeof import('../src/lib/power')>()),
  isOnWifi: () => h.wifi,
}));
vi.mock('../src/stores/prefs', () => ({
  usePrefs: { getState: () => ({ mixesOnMobileData: h.mobileData }) },
}));
vi.mock('../src/stores/similar', () => ({
  useSimilar: { getState: () => ({ cancelMixDownloads: h.suggestions }) },
}));
vi.mock('../src/stores/offline', () => ({
  useOffline: { getState: () => ({ cancelMixDownloads: h.own }) },
}));

import { stopBlockedDownloads } from '../src/mixes/network';

beforeEach(() => {
  h.wifi = true;
  h.mobileData = false;
  vi.clearAllMocks();
});

describe('stopBlockedDownloads', () => {
  it('lets them go on with wifi, or with mobile data if allowed', () => {
    stopBlockedDownloads();
    h.wifi = false;
    h.mobileData = true;
    stopBlockedDownloads();
    expect(h.suggestions).not.toHaveBeenCalled();
    expect(h.own).not.toHaveBeenCalled();
  });

  it.each([false, undefined])('cancels both kinds without wifi (%s)', (wifi) => {
    h.wifi = wifi;
    stopBlockedDownloads();
    expect(h.suggestions).toHaveBeenCalledTimes(1);
    expect(h.own).toHaveBeenCalledTimes(1);
  });
});
