import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Library {
  loaded: boolean;
  loading: boolean;
  order: string[];
}

const h = vi.hoisted(() => ({
  library: { loaded: true, loading: false, order: [] as string[] },
  listeners: new Set<(s: unknown, prev: unknown) => void>(),
  status: { daily: 'small', weekly: 'small' },
  refresh: vi.fn(async () => undefined),
  offline: new Set<(s: unknown, prev: unknown) => void>(),
  prefs: new Set<(s: unknown, prev: unknown) => void>(),
  network: new Set<() => void>(),
  stopBlocked: vi.fn(),
}));

vi.mock('../src/mixes/network', () => ({ stopBlockedDownloads: h.stopBlocked }));

vi.mock('../src/native/platform', () => ({ isNative: true }));
vi.mock('../src/stores/connectivity', () => ({ onReconnect: () => () => {} }));
vi.mock('../src/stores/library', () => ({
  useLibrary: {
    subscribe: (fn: (s: unknown, prev: unknown) => void) => {
      h.listeners.add(fn);
      return () => h.listeners.delete(fn);
    },
  },
}));
vi.mock('../src/stores/mixes', () => ({
  useMixes: { getState: () => ({ status: h.status, refresh: h.refresh }) },
}));
vi.mock('../src/stores/similar', () => ({ useSimilar: { subscribe: () => () => {} } }));

vi.mock('../src/stores/offline', () => ({
  useOffline: {
    subscribe: (fn: (s: unknown, prev: unknown) => void) => {
      h.offline.add(fn);
      return () => h.offline.delete(fn);
    },
  },
}));
vi.mock('../src/stores/prefs', () => ({
  usePrefs: {
    subscribe: (fn: (s: unknown, prev: unknown) => void) => {
      h.prefs.add(fn);
      return () => h.prefs.delete(fn);
    },
  },
}));

function change(patch: Partial<Library>) {
  const prev = h.library;
  h.library = { ...prev, ...patch };
  h.listeners.forEach((fn) => fn(h.library, prev));
}

let stop: () => void;

beforeEach(async () => {
  vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
  h.library = { loaded: true, loading: false, order: ['a'] };
  h.status = { daily: 'small', weekly: 'small' };
  h.refresh.mockClear();
  h.stopBlocked.mockClear();
  vi.stubGlobal('navigator', {
    connection: {
      addEventListener: (_: string, fn: () => void) => h.network.add(fn),
      removeEventListener: (_: string, fn: () => void) => h.network.delete(fn),
    },
  });
  const { startMixWatch } = await import('../src/mixes/watch');
  stop = startMixWatch();
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

describe('mix watch', () => {
  it('refreshes as soon as a song is added to a library that was too small', () => {
    change({ order: ['b', 'a'] });
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });

  it('ignores new songs once there are enough', () => {
    h.status = { daily: 'idle', weekly: 'idle' };
    change({ order: ['b', 'a'] });
    expect(h.refresh).not.toHaveBeenCalled();
  });

  it('ignores library changes that leave the songs as they were', () => {
    change({});
    expect(h.refresh).not.toHaveBeenCalled();
  });

  it('refreshes when the library finishes loading', () => {
    h.status = { daily: 'idle', weekly: 'idle' };
    change({ loading: true });
    change({ loading: false });
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });

  it('refreshes when the offline songs have been read', () => {
    h.offline.forEach((fn) => fn({ ready: true }, { ready: false }));
    h.offline.forEach((fn) => fn({ ready: true }, { ready: true }));
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });

  it('refreshes when the mobile data switch changes', () => {
    h.prefs.forEach((fn) => fn({ mixesOnMobileData: true }, { mixesOnMobileData: false }));
    h.prefs.forEach((fn) => fn({ mixesOnMobileData: true }, { mixesOnMobileData: true }));
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });

  it('stops what may no longer download when the network changes', () => {
    h.network.forEach((fn) => fn());
    expect(h.stopBlocked).toHaveBeenCalledTimes(1);
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });

  it('also stops them when the mobile data switch changes', () => {
    h.prefs.forEach((fn) => fn({ mixesOnMobileData: false }, { mixesOnMobileData: true }));
    expect(h.stopBlocked).toHaveBeenCalledTimes(1);
  });

  it('stops listening when stopped', () => {
    stop();
    expect(h.offline.size + h.prefs.size + h.listeners.size + h.network.size).toBe(0);
  });
});
