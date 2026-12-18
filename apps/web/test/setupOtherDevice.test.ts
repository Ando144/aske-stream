import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/offline/db', () => ({ getDb: vi.fn(), kvGet: vi.fn() }));

import { useSetup } from '../src/stores/setup';

describe('pairFromOtherDevice', () => {
  beforeEach(() => {
    useSetup.setState({
      status: 'ready',
      config: { home: 'device' },
      changing: false,
      pairNeedsAddress: false,
    });
  });

  it('opens pairing needing the address and keeps the way back from ready', () => {
    useSetup.getState().pairFromOtherDevice();
    const s = useSetup.getState();
    expect(s.status).toBe('pair');
    expect(s.pairNeedsAddress).toBe(true);
    expect(s.changing).toBe(true);
  });

  it('does not set changing on first run', () => {
    useSetup.setState({ status: 'choose', config: null });
    useSetup.getState().pairFromOtherDevice();
    expect(useSetup.getState().changing).toBe(false);
  });

  it('backToChoice clears the flag', () => {
    useSetup.getState().pairFromOtherDevice();
    useSetup.getState().backToChoice();
    expect(useSetup.getState().pairNeedsAddress).toBe(false);
  });

  it('cancelChange clears the flag', () => {
    useSetup.getState().pairFromOtherDevice();
    useSetup.getState().cancelChange();
    expect(useSetup.getState().pairNeedsAddress).toBe(false);
  });
});
