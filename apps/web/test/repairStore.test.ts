import { beforeEach, describe, expect, it, vi } from 'vitest';

const kv = new Map<string, unknown>();
const checkTrack = vi.fn();
const enqueue = vi.fn(async (items: unknown[]) => items.length);
let listener: ((s: { jobs: unknown[] }) => void) | undefined;
const toast = vi.fn();
const prefs = new Map<string, unknown>();
let tracks: Record<string, unknown> = {};

vi.mock('../src/native/platform', () => ({ isNative: true }));
vi.mock('../src/offline/db', () => ({
  kvGet: async (k: string) => kv.get(k),
  kvSet: async (k: string, v: unknown) => void kv.set(k, v),
}));
vi.mock('../src/downloads/healthCheck', () => ({
  checkTrack: (...a: unknown[]) => checkTrack(...a),
}));
vi.mock('../src/stores/downloads', () => ({
  useDownloads: {
    getState: () => ({ enqueue }),
    subscribe: (fn: typeof listener) => void (listener = fn),
  },
}));
vi.mock('../src/stores/library', () => ({ useLibrary: { getState: () => ({ tracks }) } }));
vi.mock('../src/stores/setup', () => ({
  useSetup: { getState: () => ({ config: { home: 'cloudflare' } }) },
}));
vi.mock('../src/stores/ui', () => ({ toast: (...a: unknown[]) => toast(...a) }));
vi.mock('../src/lib/power', () => ({ isOnWifi: () => true }));
vi.mock('../src/lib/storage', () => ({
  loadValue: (k: string, d: unknown) => (prefs.has(k) ? prefs.get(k) : d),
  savePref: (k: string, v: unknown) => void prefs.set(k, v),
}));
vi.mock('../src/i18n', () => ({ t: (k: string) => k }));

const make = (n: number, extra: Record<string, unknown> = {}) => {
  const out: Record<string, unknown> = {};
  for (let i = 0; i < n; i++) {
    const id = `t${String(i).padStart(3, '0')}`;
    out[id] = {
      id,
      title: id,
      artist: 'a',
      source: 'youtube',
      sourceRef: `v${i}`,
      locations: { cloudflare: id },
      ...extra,
    };
  }
  return out;
};

async function load() {
  vi.resetModules();
  vi.useFakeTimers();
  return (await import('../src/stores/repair')).useRepair;
}

beforeEach(() => {
  kv.clear();
  checkTrack.mockReset();
  enqueue.mockClear();
  toast.mockClear();
  prefs.clear();
  vi.stubGlobal('document', { visibilityState: 'visible' });
});

describe('repair store', () => {
  it('runs a 120-song round in 3 batches, suspects first, and stores lastRoundAt', async () => {
    tracks = make(120);
    prefs.set('repair-suspects', ['t119']);
    checkTrack.mockResolvedValue('ok');
    const repair = await load();
    const run = repair.getState().checkNow();
    await vi.runAllTimersAsync();
    await run;
    expect(checkTrack).toHaveBeenCalledTimes(121); // 120 + the suspect, seen again when the cursor reaches it
    expect(checkTrack.mock.calls[0]![0]).toMatchObject({ id: 't119' });
    expect((kv.get('repair-health') as { lastRoundAt: number }).lastRoundAt).toBeGreaterThan(0);
    vi.useRealTimers();
  });

  it('unknown marks nothing; broken ones feed repairAll with replaceTrackId', async () => {
    tracks = {
      ...make(2),
      x: { id: 'x', title: 'f', artist: 'a', source: null, sourceRef: null, locations: {} },
    };
    checkTrack.mockImplementation(async (t: { id: string }) =>
      t.id === 't000' ? 'broken' : 'unknown',
    );
    const repair = await load();
    const run = repair.getState().checkNow();
    await vi.runAllTimersAsync();
    await run;
    expect(repair.getState().broken).toEqual(['t000']);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(await repair.getState().repairAll()).toBe(1);
    expect(enqueue.mock.calls[0]![0]).toEqual([
      { videoId: 'v0', title: 't000', author: 'a', replaceTrackId: 't000' },
    ]);
    // Saved, but not repaired yet: the warning stays until the job is done.
    expect(repair.getState().broken).toEqual(['t000']);
    listener!({ jobs: [{ replaceTrackId: 't000', status: 'error' }] });
    expect(repair.getState().broken).toEqual(['t000']);
    listener!({ jobs: [{ replaceTrackId: 't000', status: 'done' }] });
    await vi.runAllTimersAsync();
    expect(repair.getState().broken).toEqual([]);
    vi.useRealTimers();
  });

  it('keeps the warning when enqueue throws', async () => {
    tracks = make(1);
    checkTrack.mockResolvedValue('broken');
    const repair = await load();
    const run = repair.getState().checkNow();
    await vi.runAllTimersAsync();
    await run;
    enqueue.mockRejectedValueOnce(new Error('boom'));
    await expect(repair.getState().repairAll()).rejects.toThrow('boom');
    expect(repair.getState().broken).toEqual(['t000']);
    vi.useRealTimers();
  });
});
