import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NativeResult } from '../src/downloads/types';

const h = vi.hoisted(() => ({
  listeners: {} as Record<string, (arg: never) => void>,
  serverListeners: [] as ((state: { behind: boolean }, before: { behind: boolean }) => void)[],
}));

const retryPendingCancels = vi.fn(async () => undefined);
const forgetCancelsFor = vi.fn();
const saveDownloaded = vi.fn();

vi.mock('../src/downloads/uploadCancels', () => ({ retryPendingCancels, forgetCancelsFor }));
vi.mock('../src/downloads/save', () => ({ saveDownloaded, saveDeviceOnly: vi.fn() }));
vi.mock('../src/downloads/cancel', () => ({
  discardSaved: vi.fn(),
  createJobControls: () => ({
    start: () => new AbortController(),
    release: () => false,
    expireStuck: () => undefined,
    reportSend: async () => undefined,
  }),
}));
vi.mock('../src/downloads/notifier', () => ({
  createDownloadNotifier: () => ({ notify: async () => undefined, templates: () => ({}) }),
}));
vi.mock('../src/downloads/imports', () => ({
  findInLibrary: () => undefined,
  pruneImports: vi.fn(),
  scheduleImportSync: vi.fn(),
  flushImportSync: vi.fn(async () => undefined),
}));
vi.mock('../src/native/platform', () => ({ isNative: true }));
vi.mock('../src/native/downloader', () => ({
  Downloader: {
    addListener: async (event: string, fn: (arg: never) => void) => {
      h.listeners[event] = fn;
    },
    pending: async () => ({ queued: [], current: null, results: [], waitingNetwork: false }),
    queue: async () => undefined,
    ack: async () => undefined,
    init: async () => ({ version: '1' }),
    updateEngine: async () => ({ updated: false, version: '1' }),
    clearDoneNotice: async () => undefined,
    requestNotifications: async () => ({ granted: true }),
  },
}));
vi.mock('../src/api/client', () => ({ api: {} }));
vi.mock('../src/stores/serverUpdate', () => ({
  useServerUpdate: {
    subscribe: (fn: (typeof h.serverListeners)[number]) => {
      h.serverListeners.push(fn);
    },
  },
}));
vi.mock('../src/stores/setup', () => ({
  useSetup: { getState: () => ({ config: { home: 'device' } }) },
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/storage/drive/auth', () => ({ DriveAuthRequired: class extends Error {} }));
vi.mock('../src/lib/storage', () => ({
  loadValue: (_key: string, fallback: unknown) => fallback,
  savePref: () => undefined,
}));

const { useDownloads } = await import('../src/stores/downloads');

beforeEach(async () => {
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('window', { addEventListener: () => undefined });
  useDownloads.setState({ jobs: [], saving: [], waitingNetwork: false });
  await useDownloads.getState().init();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pending cancellations and the server version', () => {
  const change = (before: boolean, behind: boolean) =>
    h.serverListeners.forEach((fn) => fn({ behind }, { behind: before }));

  it('subscribes once, however many times the store starts', async () => {
    await useDownloads.getState().init();
    expect(h.serverListeners).toHaveLength(1);
  });

  it('retries them when the server stops being behind', () => {
    change(true, false);
    expect(retryPendingCancels).toHaveBeenCalledOnce();
  });

  it.each([
    [false, false],
    [false, true],
    [true, true],
  ])('does not retry them when behind goes from %s to %s', (before, behind) => {
    change(before, behind);
    expect(retryPendingCancels).not.toHaveBeenCalled();
  });
});

describe('completing a save', () => {
  it.each([
    ['saved', { kind: 'saved', track: { id: 'tr' }, timings: {} }, 'done'],
    ['already there', { kind: 'duplicate', trackId: 'tr' }, 'skipped'],
  ])('forgets the pending cancellations of its video (%s)', async (_name, outcome, status) => {
    saveDownloaded.mockResolvedValue(outcome);
    await useDownloads.getState().enqueue([{ videoId: 'vid', title: 'vid', author: '' }]);
    expect(forgetCancelsFor).not.toHaveBeenCalled();
    const jobId = useDownloads.getState().jobs[0]!.id;
    const result: NativeResult = {
      jobId,
      ok: true,
      path: '/x/a.webm',
      bytes: 10,
      ext: 'webm',
      info: { id: 'vid', title: 'vid' },
      elapsedMs: 5,
    };
    h.listeners.finished!(result as never);
    await vi.waitFor(() => expect(useDownloads.getState().jobs[0]!.status).toBe(status));
    expect(forgetCancelsFor).toHaveBeenCalledExactlyOnceWith('vid');
  });
});
