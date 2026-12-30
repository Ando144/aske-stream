import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  vi.resetModules();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
  vi.stubGlobal('window', {});
  vi.stubGlobal('document', {
    documentElement: { dataset: {} },
    querySelector: () => null,
  });
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }));
});

describe('prefs', () => {
  it('loads the rest and never writes back the removed volume setting', async () => {
    store.set('aske:prefs', JSON.stringify({ normalizeVolume: true, crossfadeSeconds: 8 }));
    const { usePrefs } = await import('../src/stores/prefs');
    expect(usePrefs.getState().crossfadeSeconds).toBe(8);
    expect(usePrefs.getState()).not.toHaveProperty('normalizeVolume');
    usePrefs.getState().set({ dataSaver: true });
    const saved = JSON.parse(store.get('aske:prefs')!) as Record<string, unknown>;
    expect(saved).toMatchObject({ crossfadeSeconds: 8, dataSaver: true });
    expect(saved).not.toHaveProperty('normalizeVolume');
  });
});
