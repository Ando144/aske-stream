import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (data: Record<string, string>) => void;

const mocks = vi.hoisted(() => ({
  handlers: new Map<string, (data: Record<string, string>) => void>(),
  toast: vi.fn(),
  lock: {
    pin: vi.fn(async () => undefined),
    unpin: vi.fn(async () => undefined),
    status: vi.fn(async () => ({ pin: 'pinned', lastChimedEndsAt: null })),
    scheduleChime: vi.fn(async (_o: unknown) => ({ exact: true })),
    cancelChime: vi.fn(async () => undefined),
    setPortrait: vi.fn(async (_o: unknown) => undefined),
  },
  guard: {
    start: vi.fn(async (_o: unknown) => undefined),
    stop: vi.fn(async () => undefined),
    status: vi.fn(async () => ({ active: true, stoppedBy: null })),
    ack: vi.fn(async () => undefined),
    addListener: vi.fn(),
  },
}));

vi.mock('../src/native/studyLock', () => ({ StudyLock: mocks.lock }));
vi.mock('../src/native/studyGuard', () => ({ StudyGuard: mocks.guard }));
vi.mock('../src/stores/ui', () => ({ toast: mocks.toast }));
vi.mock('../src/i18n', () => ({
  t: (key: string, vars?: Record<string, string>) => (vars?.app ? `${key}:${vars.app}` : key),
  useI18n: { getState: () => ({ language: 'en' }) },
}));

import { createSession, type LockMode } from '../src/study/session';

const NOW = 1_000_000;

let lock: typeof import('../src/study/lock');
let states: string[];
let page: EventTarget & { visibilityState: string };

const session = (mode: LockMode) => createSession(NOW, 25, { kind: 'library' }, 's', mode);
const emit = (event: string, data: Record<string, string>) =>
  (mocks.handlers.get(event) as Handler)(data);

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  mocks.handlers.clear();
  mocks.guard.addListener.mockImplementation(async (event: string, fn: Handler) => {
    mocks.handlers.set(event, fn);
    return { remove: async () => undefined };
  });
  page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', page);
  vi.resetModules();
  lock = await import('../src/study/lock');
  states = [];
  lock.onLockChange((s) => states.push(s));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('readLock', () => {
  const starting = { state: 'starting' as const, bad: 0 };

  it('is on as soon as one reading is good', () => {
    expect(lock.readLock(starting, true, 0)).toEqual({ state: 'on', bad: 0 });
  });

  it('needs two bad readings in a row to turn off', () => {
    const one = lock.readLock({ state: 'on', bad: 0 }, false, 10_000);
    expect(one.state).toBe('on');
    expect(lock.readLock(one, false, 12_000).state).toBe('off');
    const good = lock.readLock(one, true, 12_000);
    expect(lock.readLock(good, false, 14_000).state).toBe('on');
  });

  it('does not turn off during the first six seconds', () => {
    const one = lock.readLock(starting, false, 2000);
    const two = lock.readLock(one, false, 4000);
    expect(two.state).toBe('starting');
    expect(lock.readLock(two, false, 6000).state).toBe('off');
  });
});

describe('engaging', () => {
  it('pins in portrait and never starts the guard', async () => {
    await lock.engageLock(session('pin'), []);
    expect(mocks.lock.setPortrait).toHaveBeenCalledWith({ on: true });
    expect(mocks.lock.pin).toHaveBeenCalledTimes(1);
    expect(mocks.guard.start).not.toHaveBeenCalled();
    expect(states).toEqual(['starting']);
  });

  it('starts the guard and never pins', async () => {
    await lock.engageLock(session('guard'), ['com.a']);
    expect(mocks.guard.start).toHaveBeenCalledWith({
      endsAt: NOW + 25 * 60_000,
      allowed: ['com.a'],
      title: 'study.guard.title',
      text: 'study.guard.text',
    });
    expect(mocks.lock.setPortrait).toHaveBeenCalledWith({ on: true });
    expect(mocks.lock.pin).not.toHaveBeenCalled();
    expect(states).toEqual(['starting', 'on']);
  });

  it('warns and does not pin when the guard does not start', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.guard.start.mockRejectedValueOnce(new Error('start_failed'));
    await lock.engageLock(session('guard'), ['com.a']);
    expect(states.at(-1)).toBe('off');
    expect(mocks.toast).toHaveBeenCalledWith('study.err.guard');
    expect(mocks.lock.pin).not.toHaveBeenCalled();
  });

  it('undoes a guard that started after the session was left', async () => {
    let started: () => void = () => undefined;
    mocks.guard.start.mockImplementationOnce(
      () => new Promise((resolve) => (started = () => resolve(undefined))),
    );
    const engaging = lock.engageLock(session('guard'), ['com.a']);
    await vi.advanceTimersByTimeAsync(0);
    await lock.releaseLock();
    mocks.guard.stop.mockClear();
    started();
    await engaging;
    expect(mocks.guard.stop).toHaveBeenCalled();
    expect(states).toEqual(['starting']);
  });
});

describe('releasing', () => {
  it('undoes everything even when every step fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const f of [mocks.lock.cancelChime, mocks.guard.stop, mocks.lock.unpin]) {
      f.mockRejectedValueOnce(new Error('boom'));
    }
    mocks.lock.setPortrait.mockRejectedValueOnce(new Error('boom'));
    await lock.releaseLock();
    expect(mocks.lock.cancelChime).toHaveBeenCalled();
    expect(mocks.guard.stop).toHaveBeenCalled();
    expect(mocks.lock.unpin).toHaveBeenCalled();
    expect(mocks.lock.setPortrait).toHaveBeenCalledWith({ on: false });
  });

  it('pinning again stops the guard', async () => {
    await lock.engageLock(session('guard'), []);
    await lock.switchToPin();
    expect(mocks.guard.stop).toHaveBeenCalled();
    expect(mocks.lock.pin).toHaveBeenCalled();
  });
});

describe('watching', () => {
  it('turns off only after two bad readings past the start', async () => {
    mocks.guard.status.mockResolvedValue({ active: false, stoppedBy: null });
    await lock.engageLock(session('guard'), []);
    vi.setSystemTime(NOW + 8000);
    await lock.pollLock();
    expect(states.at(-1)).toBe('on');
    await lock.pollLock();
    expect(states.at(-1)).toBe('off');
    mocks.guard.status.mockResolvedValue({ active: true, stoppedBy: null });
  });

  it('acknowledges a return at once when the page is visible', async () => {
    await lock.engageLock(session('guard'), []);
    emit('guardReturned', { id: 'com.b', label: 'Chat' });
    expect(mocks.toast).toHaveBeenCalledWith('study.guard.returned:Chat');
    expect(mocks.guard.ack).toHaveBeenCalledTimes(1);
    emit('guardReturned', { id: 'com.b', label: '' });
    expect(mocks.toast).toHaveBeenCalledWith('study.guard.returnedUnknown');
  });

  it('does not acknowledge while the page is hidden', async () => {
    await lock.engageLock(session('guard'), []);
    page.visibilityState = 'hidden';
    emit('guardReturned', { id: 'com.b', label: 'Chat' });
    page.dispatchEvent(new Event('visibilitychange'));
    expect(mocks.guard.ack).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalled();
    page.visibilityState = 'visible';
    page.dispatchEvent(new Event('visibilitychange'));
    page.dispatchEvent(new Event('visibilitychange'));
    expect(mocks.guard.ack).toHaveBeenCalledTimes(1);
  });

  it.each(['permission', 'unanswered', 'closed'])('turns off at once on %s', async (reason) => {
    await lock.engageLock(session('guard'), []);
    emit('guardStopped', { reason });
    expect(states.at(-1)).toBe('off');
  });

  it('ignores a stop it asked for, and any stop after the session', async () => {
    await lock.engageLock(session('guard'), []);
    emit('guardStopped', { reason: 'ended' });
    expect(states.at(-1)).toBe('on');
    await lock.releaseLock();
    emit('guardStopped', { reason: 'closed' });
    expect(states.at(-1)).toBe('on');
  });
});
