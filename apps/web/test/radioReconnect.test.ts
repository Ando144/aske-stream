import { describe, expect, it } from 'vitest';
import { failed, freshOutage, progressed, waited, type Outage } from '../src/player/radioReconnect';

/** Fails again right after each wait; returns the waits and the fault that ends it. */
function exhaust(start: Outage) {
  let outage = start;
  let now = 0;
  const delays: number[] = [];
  for (let i = 0; i < 100; i++) {
    const result = failed(outage, now);
    if ('fault' in result.step) return { delays, fault: result.step.fault, now };
    delays.push(result.step.retryInMs / 1000);
    now += result.step.retryInMs;
    outage = result.outage;
  }
  throw new Error('never gave up');
}

const heard = () => progressed(freshOutage, 0);

describe('a station that never sounded', () => {
  it('tries at 2 and 5 seconds and says it is unreachable', () => {
    expect(exhaust(freshOutage)).toMatchObject({ delays: [2, 5], fault: 'unreachable' });
  });
});

describe('a station that was sounding', () => {
  it('backs off up to 30 s and gives up after 5 minutes', () => {
    const run = exhaust(heard());
    expect(run.delays.slice(0, 8)).toEqual([1, 2, 5, 10, 20, 30, 30, 30]);
    expect(run.fault).toBe('interrupted');
    expect(run.now).toBeGreaterThanOrEqual(5 * 60_000);
    expect(run.now).toBeLessThan(5 * 60_000 + 30_000);
  });

  it('starts counting again after 30 seconds of sound', () => {
    let outage = failed(failed(heard(), 0).outage, 1000).outage;
    outage = progressed(progressed(outage, 3000), 33_000);
    expect(failed(outage, 40_000).step).toEqual({ retryInMs: 1000 });
  });

  it('keeps the count if the sound was shorter', () => {
    let outage = failed(heard(), 0).outage;
    outage = progressed(progressed(outage, 1000), 20_000);
    expect(failed(outage, 21_000).step).toEqual({ retryInMs: 2000 });
  });

  it('does not count the time without network', () => {
    const outage = waited(failed(heard(), 0).outage, 8 * 60_000);
    expect(failed(outage, 8 * 60_000 + 1000).step).toEqual({ retryInMs: 2000 });
  });
});
