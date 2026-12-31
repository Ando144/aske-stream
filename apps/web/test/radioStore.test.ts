import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Station } from '@aske/shared';

const mocks = vi.hoisted(() => ({ updateStation: vi.fn(), toast: vi.fn() }));

vi.mock('../src/stores/setup', () => ({
  getHome: () => ({ updateStation: mocks.updateStation }),
  useSetup: { getState: () => ({ config: null }) },
}));
vi.mock('../src/stores/ui', () => ({ toast: mocks.toast }));
vi.mock('../src/api/client', () => ({
  api: {},
  ApiError: class extends Error {
    status = 0;
  },
}));

import { useRadio } from '../src/stores/radio';

const station = (over: Partial<Station> = {}) =>
  ({ id: 's1', name: 'Old', favicon: '', isCustom: true, likedAt: 1, ...over }) as Station;
const current = () => useRadio.getState().stations[0]!;

describe('editStation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useRadio.setState({ stations: [station()], loaded: true });
  });

  it('shows the change before it is saved', async () => {
    let finish: (s: Station) => void = () => {};
    mocks.updateStation.mockReturnValue(new Promise<Station>((r) => (finish = r)));
    const done = useRadio.getState().editStation('s1', { name: 'New' });
    expect(current().name).toBe('New');
    finish(station({ name: 'New' }));
    await expect(done).resolves.toBe(true);
    expect(mocks.updateStation).toHaveBeenCalledWith('s1', { name: 'New' });
  });

  it('goes back and says so when saving fails', async () => {
    mocks.updateStation.mockRejectedValue(new Error('nope'));
    const patch = { name: 'New', favicon: 'https://x/i.jpg' };
    await expect(useRadio.getState().editStation('s1', patch)).resolves.toBe(false);
    expect(current()).toMatchObject({ name: 'Old', favicon: '' });
    expect(mocks.toast).toHaveBeenCalledWith('nope', 'error');
  });

  it('only edits your own stations', async () => {
    useRadio.setState({ stations: [station({ isCustom: false })] });
    await expect(useRadio.getState().editStation('s1', { name: 'New' })).resolves.toBe(false);
    expect(mocks.updateStation).not.toHaveBeenCalled();
    expect(current().name).toBe('Old');
  });
});
