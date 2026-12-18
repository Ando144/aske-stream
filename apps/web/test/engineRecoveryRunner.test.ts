import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../src/i18n';
import type { DownloadsState } from '../src/downloads/jobsStore';
import type { DownloadJob } from '../src/downloads/types';

const native = vi.hoisted(() => ({
  updateEngine: vi.fn(async (_o?: { channel?: string }) => ({
    updated: true,
    version: '2026.1.1',
  })),
  ack: vi.fn(async (_o: { jobId: string }) => undefined),
}));
vi.mock('../src/native/downloader', () => ({ Downloader: native }));
vi.mock('../src/telemetry/errors', () => ({ countError: vi.fn() }));
vi.mock('../src/stores/library', () => ({ useLibrary: { getState: () => ({ tracks: {} }) } }));
vi.mock('../src/downloads/imports', () => ({ findInLibrary: () => undefined }));
vi.mock('../src/storage/drive/auth', () => ({ DriveAuthRequired: class extends Error {} }));
vi.mock('../src/lib/storage', () => {
  const store = new Map<string, string>();
  return {
    loadValue: (key: string, fallback: unknown) => {
      const raw = store.get(key);
      return raw === undefined ? fallback : JSON.parse(raw);
    },
    savePref: (key: string, value: unknown) => store.set(key, JSON.stringify(value)),
    __store: store,
  };
});

import * as storage from '../src/lib/storage';
import { RECOVERY_KEY, type RecoveryState } from '../src/downloads/engineRecovery';
import { createEngineRecovery } from '../src/downloads/engineRecoveryRunner';
import { jobsForNative } from '../src/downloads/pipeline';

const CHANGED = 'ERROR: Unable to extract nsig function code';
const HOUR = 3600 * 1000;
const T0 = Date.UTC(2026, 11, 18, 12);

function job(id: string, patch: Partial<DownloadJob> = {}): DownloadJob {
  return {
    id,
    videoId: `v${id}`,
    title: id,
    author: '',
    thumbnail: '',
    status: 'downloading',
    progress: 50,
    keepOffline: false,
    createdAt: 1,
    ...patch,
  };
}

function setup(jobs: DownloadJob[]) {
  let state = {
    jobs,
    engine: { status: 'ready', version: '2025.1.1', updatedAt: T0 - 24 * HOUR },
    youtubeBroken: null,
    engineRecovering: false,
  } as unknown as DownloadsState;
  const get = () => state;
  const set = (patch: Partial<DownloadsState>) => {
    state = { ...state, ...patch };
  };
  const update = (id: string, patch: Partial<DownloadJob>) =>
    set({ jobs: state.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) });
  const resume = vi.fn(async () => undefined);
  const recovery = createEngineRecovery({ get, set, update, resume });
  const saved = () => storage.loadValue<RecoveryState | null>(RECOVERY_KEY, null);
  return { recovery, get, resume, saved };
}

describe('engine recovery runner', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: T0 });
    (storage as unknown as { __store: Map<string, string> }).__store.clear();
    native.updateEngine.mockClear();
    native.ack.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('ignores errors that are not YouTube changing', () => {
    const { recovery } = setup([job('a')]);
    expect(recovery.onFailure(job('a'), 'Video unavailable')).toBe(false);
  });

  it('goes stable, then nightly, then parks for 12 hours', async () => {
    const { recovery, get, saved } = setup([job('a')]);
    expect(recovery.onFailure(get().jobs[0]!, CHANGED)).toBe(true);
    expect(get().engineRecovering).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(native.updateEngine).toHaveBeenLastCalledWith({ channel: 'stable' });
    expect(get().jobs[0]).toMatchObject({ status: 'queued', engineRetries: 1 });
    expect(get().jobs[0]!.heldUntil).toBeUndefined();

    recovery.onFailure({ ...get().jobs[0]!, status: 'downloading' }, CHANGED);
    await vi.advanceTimersByTimeAsync(0);
    expect(native.updateEngine).toHaveBeenLastCalledWith({ channel: 'nightly' });

    recovery.onFailure({ ...get().jobs[0]!, status: 'downloading' }, CHANGED);
    await vi.advanceTimersByTimeAsync(0);
    expect(native.updateEngine).toHaveBeenCalledTimes(2);
    expect(get().youtubeBroken).toEqual({ parkedUntil: T0 + 12 * HOUR });
    expect(get().jobs[0]).toMatchObject({ status: 'queued', heldUntil: T0 + 12 * HOUR });
    expect(get().jobs[0]!.error).toBeUndefined();
    expect(saved()!.level).toBe('parked');
  });

  it('does not climb a step for a failure that arrives during an update', async () => {
    const { recovery, get, saved } = setup([job('a'), job('b')]);
    recovery.onFailure(get().jobs[0]!, CHANGED);
    recovery.onFailure(get().jobs[1]!, CHANGED);
    await vi.advanceTimersByTimeAsync(0);
    expect(native.updateEngine).toHaveBeenCalledTimes(1);
    expect(saved()!.level).toBe('updated_stable');
    expect(get().jobs.map((j) => j.status)).toEqual(['queued', 'queued']);
    expect(get().jobs.every((j) => j.heldUntil === undefined)).toBe(true);
  });

  it('holds a job for an hour when the update itself fails', async () => {
    native.updateEngine.mockRejectedValueOnce(new Error('offline'));
    const { recovery, get, saved } = setup([job('a')]);
    recovery.onFailure(get().jobs[0]!, CHANGED);
    await vi.advanceTimersByTimeAsync(0);
    expect(get().jobs[0]).toMatchObject({ status: 'queued', heldUntil: T0 + HOUR });
    expect(saved()).toBeNull();
    expect(get().engineRecovering).toBe(false);
  });

  it('logs a failed engine update and keeps going without crashing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    native.updateEngine.mockRejectedValueOnce(new Error('offline'));
    const { recovery, get } = setup([job('a')]);
    recovery.onFailure(get().jobs[0]!, CHANGED);
    await vi.advanceTimersByTimeAsync(0);
    expect(warn).toHaveBeenCalledWith('yt-dlp update failed', expect.any(Error));
    expect(get().engineRecovering).toBe(false);
    warn.mockRestore();
  });

  it('gives up on a video that fails twice while others download fine', () => {
    const { recovery, get } = setup([job('a', { engineRetries: 2 })]);
    expect(recovery.onFailure(get().jobs[0]!, CHANGED)).toBe(true);
    expect(get().jobs[0]).toMatchObject({ status: 'error' });
    expect(native.updateEngine).not.toHaveBeenCalled();
    expect(native.ack).toHaveBeenCalledWith({ jobId: 'a' });
  });

  it('shows the all-clients message when it gives up on such a failure', () => {
    const { recovery, get } = setup([job('a', { engineRetries: 2 })]);
    recovery.onFailure(get().jobs[0]!, 'all_clients_failed');
    expect(get().jobs[0]).toMatchObject({
      status: 'error',
      error: t('ytEngine.err.allClients'),
    });
  });

  it('keeps held jobs away from the phone until their time, and a success clears the notice', async () => {
    const { recovery, get, resume } = setup([job('a')]);
    for (let i = 0; i < 3; i++) {
      recovery.onFailure({ ...get().jobs[0]!, status: 'downloading' }, CHANGED);
      await vi.advanceTimersByTimeAsync(0);
    }
    const held = get().jobs;
    expect(jobsForNative(held, new Set(), T0)).toEqual([]);
    expect(jobsForNative(held, new Set(), T0 + 12 * HOUR + 1)).toHaveLength(1);

    recovery.onSuccess();
    expect(get().youtubeBroken).toBeNull();
    expect(get().jobs[0]!.heldUntil).toBeUndefined();
    expect(resume).toHaveBeenCalled();
  });

  it('tries nightly again by itself when the 12 hours pass', async () => {
    const { recovery, get } = setup([job('a')]);
    for (let i = 0; i < 3; i++) {
      recovery.onFailure({ ...get().jobs[0]!, status: 'downloading' }, CHANGED);
      await vi.advanceTimersByTimeAsync(0);
    }
    native.updateEngine.mockClear();
    await vi.advanceTimersByTimeAsync(12 * HOUR + 1);
    expect(native.updateEngine).toHaveBeenCalledWith({ channel: 'nightly' });
    expect(get().youtubeBroken).toBeNull();
    expect(get().jobs[0]!.heldUntil).toBeUndefined();
  });

  it('"Try now" updates to nightly and releases the held jobs', async () => {
    const { recovery, get } = setup([job('a')]);
    for (let i = 0; i < 3; i++) {
      recovery.onFailure({ ...get().jobs[0]!, status: 'downloading' }, CHANGED);
      await vi.advanceTimersByTimeAsync(0);
    }
    native.updateEngine.mockClear();
    await recovery.tryNow();
    expect(native.updateEngine).toHaveBeenCalledWith({ channel: 'nightly' });
    expect(get().youtubeBroken).toBeNull();
    expect(get().jobs[0]).toMatchObject({ status: 'queued' });
    expect(get().jobs[0]!.heldUntil).toBeUndefined();
  });

  it('init restores the notice while still parked', () => {
    storage.savePref(RECOVERY_KEY, {
      channel: 'nightly',
      level: 'parked',
      parkedUntil: T0 + HOUR,
    });
    const { recovery, get } = setup([job('a', { status: 'queued', heldUntil: T0 + HOUR })]);
    recovery.init();
    expect(get().youtubeBroken).toEqual({ parkedUntil: T0 + HOUR });
  });
});
