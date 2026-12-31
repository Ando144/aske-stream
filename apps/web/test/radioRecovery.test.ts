import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/stores/radio', () => ({ catalog: { click: async () => {} } }));
vi.mock('../src/stores/ui', () => ({ toast() {} }));
vi.mock('../src/stores/prefs', () => ({ usePrefs: {} }));
vi.mock('../src/stores/connectivity', () => ({ canUseNetwork: () => true }));
vi.mock('../src/player/runtime', () => ({
  audio: {},
  rt: {},
  pauseAudio() {},
  resetSource() {},
}));

import { createRadioRecovery, type RecoveryDeps } from '../src/player/radioRecovery';

function setup() {
  const world = {
    online: true,
    wanted: true,
    advancing: false,
    currentTime: 0,
    cut: false,
    httpFallbacks: 0,
    httpOnly: false,
    status: 'ok',
    fault: null as string | null,
    key: null as string | null,
  };
  const deps = {
    now: () => Date.now(),
    every: (fn: () => void, ms: number) => {
      const id = setInterval(fn, ms);
      return () => clearInterval(id);
    },
    online: () => world.online,
    sample: () => {
      if (world.advancing) world.currentTime += 0.5;
      return { currentTime: world.currentTime, paused: false };
    },
    wanted: () => world.wanted,
    cutWatched: () => world.cut,
    reconnect: vi.fn(),
    tryHttp: () => world.httpFallbacks-- > 0,
    httpOnly: () => world.httpOnly,
    hold: vi.fn(),
    halt: vi.fn(),
    report: (key: string | null, status: string, fault: string | null) =>
      Object.assign(world, { key, status, fault }),
  } satisfies RecoveryDeps;
  const recovery = createRadioRecovery(deps);
  recovery.begin('a');
  return { world, deps, recovery };
}

const seconds = (s: number) => vi.advanceTimersByTime(s * 1000);
/** The station sounds for a moment, then stops being advanced. */
function sound(s: ReturnType<typeof setup>, forSeconds = 2) {
  s.recovery.sounded();
  s.world.advancing = true;
  seconds(forSeconds);
  s.world.advancing = false;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('causes', () => {
  it('reconnects 1 s after an error on a station that was sounding', () => {
    const s = setup();
    sound(s);
    s.recovery.error();
    expect(s.world.status).toBe('reconnecting');
    expect(s.deps.hold).toHaveBeenCalled();
    seconds(0.5);
    expect(s.deps.reconnect).not.toHaveBeenCalled();
    seconds(1);
    expect(s.deps.reconnect).toHaveBeenCalledTimes(1);
  });

  it('treats 12 s without advancing as a cut', () => {
    const s = setup();
    sound(s);
    seconds(11);
    expect(s.world.status).toBe('ok');
    seconds(2);
    expect(s.world.status).toBe('reconnecting');
  });

  it('gives the first connection 20 s', () => {
    const s = setup();
    seconds(19);
    expect(s.world.status).toBe('ok');
    seconds(2);
    expect(s.world.status).toBe('reconnecting');
  });

  it('does not call it stalled while the user does not want sound', () => {
    const s = setup();
    sound(s);
    s.world.wanted = false;
    seconds(60);
    s.recovery.error();
    expect(s.world.status).toBe('ok');
  });

  it('ignores a second error while waiting to retry', () => {
    const s = setup();
    sound(s);
    s.recovery.error();
    s.recovery.error();
    seconds(1.5);
    expect(s.deps.reconnect).toHaveBeenCalledTimes(1);
  });

  it('gives up on a station that never sounded as unreachable', () => {
    const s = setup();
    s.recovery.error();
    seconds(2.5);
    s.recovery.error();
    seconds(5.5);
    s.recovery.error();
    expect(s.world).toMatchObject({ status: 'failed', fault: 'unreachable' });
    expect(s.deps.halt).toHaveBeenCalled();
    seconds(120);
    expect(s.deps.reconnect).toHaveBeenCalledTimes(2);
  });

  it('gives up as interrupted after 5 minutes of retries', () => {
    const s = setup();
    sound(s);
    s.deps.reconnect.mockImplementation(() => s.recovery.error());
    s.recovery.error();
    seconds(6 * 60);
    expect(s.world).toMatchObject({ status: 'failed', fault: 'interrupted' });
  });

  it('tries http before counting the failure', () => {
    const s = setup();
    s.world.httpFallbacks = 1;
    s.recovery.error();
    expect(s.world.status).toBe('ok');
    s.recovery.error();
    expect(s.world.status).toBe('reconnecting');
  });

  it('does not retry an http station the browser blocks', () => {
    const s = setup();
    s.world.httpOnly = true;
    s.recovery.error();
    expect(s.world).toMatchObject({ status: 'failed', fault: 'httpOnly' });
    seconds(60);
    expect(s.deps.reconnect).not.toHaveBeenCalled();
  });
});

describe('without network', () => {
  it('waits without spending attempts and retries when it is back', () => {
    const s = setup();
    sound(s);
    s.world.online = false;
    s.recovery.error();
    expect(s.world.status).toBe('waitingNetwork');
    seconds(9 * 60);
    expect(s.deps.reconnect).not.toHaveBeenCalled();
    s.world.online = true;
    seconds(2);
    expect(s.world.status).toBe('reconnecting');
    expect(s.deps.reconnect).toHaveBeenCalledTimes(1);
  });

  it('waits after another app cut the sound, and connects once there is network', () => {
    const s = setup();
    s.recovery.cancel();
    s.world.online = false;
    s.recovery.beginOffline('a');
    expect(s.world).toMatchObject({ key: 'a', status: 'waitingNetwork' });
    expect(s.recovery.active()).toBe(true);
    expect(s.deps.halt).not.toHaveBeenCalled();
    seconds(30);
    expect(s.deps.reconnect).not.toHaveBeenCalled();
    s.world.online = true;
    s.deps.reconnect.mockImplementation(() => s.recovery.error());
    seconds(60);
    expect(s.deps.reconnect.mock.calls.length).toBeGreaterThan(2);
    expect(s.world.status).toBe('reconnecting');
  });

  it('gives up after 10 minutes as offline', () => {
    const s = setup();
    s.world.online = false;
    s.recovery.error();
    seconds(10 * 60 + 1);
    expect(s.world).toMatchObject({ status: 'failed', fault: 'offline' });
  });
});

describe('cancelling', () => {
  it('a pause during the wait stops everything', () => {
    const s = setup();
    sound(s);
    s.recovery.error();
    expect(s.recovery.active()).toBe(true);
    s.recovery.stop();
    expect(s.recovery.active()).toBe(false);
    expect(s.deps.halt).toHaveBeenCalled();
    seconds(60);
    expect(s.deps.reconnect).not.toHaveBeenCalled();
    expect(s.world.status).toBe('ok');
  });

  it('a pause while it sounds does not silence anything itself', () => {
    const s = setup();
    sound(s);
    s.recovery.stop();
    expect(s.deps.halt).not.toHaveBeenCalled();
  });

  it('another station forgets the pending retry', () => {
    const s = setup();
    sound(s);
    s.recovery.error();
    s.recovery.begin('b');
    expect(s.world).toMatchObject({ key: 'b', status: 'ok' });
    seconds(10);
    expect(s.deps.reconnect).not.toHaveBeenCalled();
  });

  it('a song cancels it', () => {
    const s = setup();
    s.recovery.error();
    s.recovery.cancel();
    seconds(30);
    expect(s.deps.reconnect).not.toHaveBeenCalled();
  });

  it('leaves it to the interruption watch when another app has the audio', () => {
    const s = setup();
    sound(s);
    s.recovery.error();
    s.world.cut = true;
    seconds(10);
    expect(s.deps.reconnect).not.toHaveBeenCalled();
  });

  it('goes back to normal when the sound returns by itself', () => {
    const s = setup();
    sound(s);
    s.recovery.error();
    s.recovery.sounded();
    expect(s.world.status).toBe('ok');
    s.world.advancing = true;
    seconds(10);
    expect(s.deps.reconnect).not.toHaveBeenCalled();
  });
});
