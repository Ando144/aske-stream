import { describe, expect, it } from 'vitest';
import { BOOT_GRACE_MS, BOOT_MAX_WAIT_MS, bootReady } from '../src/lib/boot';

const boot = (over: Partial<Parameters<typeof bootReady>[0]>) =>
  bootReady({ setupLoading: false, hasHome: true, elapsedMs: 0, connection: 'checking', ...over });

describe('bootReady', () => {
  it('is ready at once: the minimum time belongs to the splash controller', () => {
    expect(boot({ connection: 'online' })).toBe(true);
  });

  it('waits while setup is loading', () => {
    expect(boot({ setupLoading: true, elapsedMs: 9000, connection: 'offline' })).toBe(false);
  });

  it('with a library, waits only a moment for the connection check', () => {
    expect(boot({ elapsedMs: BOOT_GRACE_MS - 1 })).toBe(false);
    expect(boot({ elapsedMs: BOOT_GRACE_MS })).toBe(true);
  });

  it('without a storage chosen, waits until the maximum', () => {
    expect(boot({ hasHome: false, elapsedMs: 3000 })).toBe(false);
    expect(boot({ hasHome: false, elapsedMs: BOOT_MAX_WAIT_MS })).toBe(true);
  });

  it('does not wait when offline', () => {
    expect(boot({ connection: 'offline' })).toBe(true);
  });
});
