import { describe, expect, it, vi } from 'vitest';
import { createPreloader, type PreloadDeps } from '../src/mixes/preload';
import type { WaitOutcome } from '../src/similar/wait';

function setup(ids: string[], over: Partial<PreloadDeps> = {}) {
  const left = [...ids];
  const download = vi.fn(async (id: string): Promise<WaitOutcome> => {
    left.splice(left.indexOf(id), 1);
    return 'ready';
  });
  const deps: PreloadDeps = {
    pending: () => left,
    enabled: () => true,
    onWifi: () => true,
    online: () => true,
    userDownloading: () => false,
    mayRunNow: async () => true,
    download,
    ...over,
  };
  return { run: createPreloader(deps), download: deps.download as typeof download };
}

const asked = (download: ReturnType<typeof setup>['download']) =>
  download.mock.calls.map(([id]) => id);

describe('createPreloader', () => {
  it('downloads every pending song in order', async () => {
    const { run, download } = setup(['a', 'b', 'c']);
    await run();
    expect(asked(download)).toEqual(['a', 'b', 'c']);
  });

  it.each<[string, Partial<PreloadDeps>]>([
    ['the mixes are off', { enabled: () => false }],
    ['there is no wifi', { onWifi: () => false }],
    ['the phone does not say if there is wifi', { onWifi: () => undefined }],
    ['there is no connection', { online: () => false }],
    ['the user is downloading', { userDownloading: () => true }],
    ['background work is not allowed', { mayRunNow: async () => false }],
  ])('downloads nothing when %s', async (_name, over) => {
    const { run, download } = setup(['a'], over);
    await run();
    expect(download).not.toHaveBeenCalled();
  });

  it('checks again before each song', async () => {
    let wifi = true;
    const download = vi.fn(async (): Promise<WaitOutcome> => {
      wifi = false;
      return 'ready';
    });
    const { run } = setup(['a', 'b'], { onWifi: () => wifi, download });
    await run();
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('tries each song twice at most, also across runs', async () => {
    const download = vi.fn(async (): Promise<WaitOutcome> => 'failed');
    const { run } = setup(['a', 'b'], { download });
    await run();
    await run();
    expect(asked(download)).toEqual(['a', 'a', 'b', 'b']);
  });

  it('stops on a timeout', async () => {
    const download = vi.fn(async (): Promise<WaitOutcome> => 'timeout');
    const { run } = setup(['a', 'b'], { download });
    await run();
    expect(asked(download)).toEqual(['a']);
  });

  it('never runs two loops at once', async () => {
    const { run, download } = setup(['a', 'b']);
    await Promise.all([run(), run()]);
    expect(asked(download)).toEqual(['a', 'b']);
  });
});
