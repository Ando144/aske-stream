import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryTasteRepo, type TasteRepo } from '../src/taste/repo';

const ui = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('../src/stores/ui', () => ui);

const data = new Map<string, string>();
const KEY = 'aske:taste-consent-v1';

async function load(repo: TasteRepo = memoryTasteRepo()) {
  vi.resetModules();
  const store = await import('../src/stores/taste');
  store.setTasteRepo(repo);
  return { ...store, repo };
}

const SONG = { trackId: 'sg-a', title: 'Song', artist: 'Band' };

beforeEach(() => {
  data.clear();
  ui.toast.mockClear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
});

describe('taste store', () => {
  it('starts unset and reads the saved answer', async () => {
    expect((await load()).useTaste.getState().consent).toBe('unset');
    data.set(KEY, '"on"');
    expect((await load()).useTaste.getState().consent).toBe('on');
    data.set(KEY, '"whatever"');
    expect((await load()).useTaste.getState().consent).toBe('unset');
  });

  it('writes nothing and learns nothing without permission', async () => {
    const { recordKeep, loadAffinity, isLearning, repo } = await load();
    recordKeep(SONG);
    expect(await repo.list()).toEqual([]);
    expect(isLearning()).toBe(false);
    expect(await loadAffinity()).toBeNull();
  });

  it('records a kept song and returns its affinity', async () => {
    const { useTaste, recordKeep, loadAffinity, isLearning, repo } = await load();
    expect(await useTaste.getState().setEnabled(true)).toBe(true);
    expect(isLearning()).toBe(true);
    recordKeep(SONG);
    expect(await repo.list()).toMatchObject([
      { kind: 'keep', trackId: 'sg-a', suggested: true, ratio: 1 },
    ]);
    const affinity = await loadAffinity();
    expect(affinity!(SONG)).toBeGreaterThan(0);
  });

  it('saves the "no" and deletes what was learnt', async () => {
    const { useTaste, recordKeep, repo } = await load();
    await useTaste.getState().setEnabled(true);
    recordKeep(SONG);
    expect(await useTaste.getState().setEnabled(false)).toBe(true);
    expect(data.get(KEY)).toBe('"off"');
    expect(await repo.list()).toEqual([]);
  });

  it('clears and keeps the permission', async () => {
    const { useTaste, recordKeep, repo } = await load();
    await useTaste.getState().setEnabled(true);
    recordKeep(SONG);
    expect(await useTaste.getState().clear()).toBe(true);
    expect(useTaste.getState().consent).toBe('on');
    expect(await repo.list()).toEqual([]);
  });

  it('keeps the "no" and says so when deleting fails', async () => {
    const broken = memoryTasteRepo();
    broken.clear = () => Promise.reject(new Error('boom'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { useTaste } = await load(broken);
    expect(await useTaste.getState().setEnabled(false)).toBe(false);
    expect(data.get(KEY)).toBe('"off"');
    expect(log).toHaveBeenCalled();
    const i18n = await import('../src/i18n');
    expect(ui.toast).toHaveBeenCalledWith(i18n.t('taste.err.clear'), 'error');
    log.mockRestore();
  });

  it('never throws, even when storage fails', async () => {
    const broken = memoryTasteRepo();
    broken.put = () => Promise.reject(new Error('boom'));
    broken.list = () => Promise.reject(new Error('boom'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { useTaste, recordKeep, loadAffinity } = await load(broken);
    await useTaste.getState().setEnabled(true);
    expect(() => recordKeep(SONG)).not.toThrow();
    expect(await loadAffinity()).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
