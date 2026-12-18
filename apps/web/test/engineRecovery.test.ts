import { describe, expect, it } from 'vitest';
import {
  FRESH_ENGINE_MS,
  INITIAL_RECOVERY,
  PARK_MS,
  afterPark,
  afterSuccess,
  afterUpdate,
  decideFailure,
  isParked,
  isStableNewer,
  type RecoveryState,
} from '../src/downloads/engineRecovery';

const NOW = 10_000_000_000;
const stale = { now: NOW, engineUpdatedAt: NOW - FRESH_ENGINE_MS - 1, updating: false };
const fresh = { now: NOW, engineUpdatedAt: NOW - 1000, updating: false };
const state = (p: Partial<RecoveryState>): RecoveryState => ({ ...INITIAL_RECOVERY, ...p });

describe('decideFailure', () => {
  it('waits while an update runs', () => {
    expect(decideFailure(INITIAL_RECOVERY, {}, { ...stale, updating: true })).toEqual({
      kind: 'wait-update',
    });
  });
  it('holds while parked', () => {
    const s = state({ level: 'parked', parkedUntil: NOW + 5 });
    expect(decideFailure(s, {}, stale)).toEqual({ kind: 'hold', until: NOW + 5 });
  });
  it('gives up on one video after two retries when nothing was tried', () => {
    expect(decideFailure(INITIAL_RECOVERY, { engineRetries: 2 }, stale)).toEqual({
      kind: 'give-up',
    });
  });
  it('updates stable when the engine is old', () => {
    expect(decideFailure(INITIAL_RECOVERY, {}, stale)).toEqual({
      kind: 'update',
      channel: 'stable',
    });
  });
  it('goes nightly when stable but the engine is fresh', () => {
    expect(decideFailure(INITIAL_RECOVERY, {}, fresh)).toEqual({
      kind: 'update',
      channel: 'nightly',
    });
  });
  it('on nightly: updates when old, parks when fresh', () => {
    const s = state({ channel: 'nightly' });
    expect(decideFailure(s, {}, stale)).toEqual({ kind: 'update', channel: 'nightly' });
    expect(decideFailure(s, {}, fresh)).toEqual({ kind: 'hold', until: NOW + PARK_MS });
  });
  it('after stable update goes nightly; after nightly update parks', () => {
    expect(decideFailure(state({ level: 'updated_stable' }), {}, fresh)).toEqual({
      kind: 'update',
      channel: 'nightly',
    });
    expect(decideFailure(state({ level: 'updated_nightly' }), {}, fresh)).toEqual({
      kind: 'hold',
      until: NOW + PARK_MS,
    });
  });
  it('after a parking that expired goes nightly', () => {
    const s = state({ level: 'parked', parkedUntil: NOW - 1 });
    expect(decideFailure(s, {}, fresh)).toEqual({ kind: 'update', channel: 'nightly' });
  });
});

describe('transitions', () => {
  it('afterUpdate', () => {
    expect(afterUpdate(INITIAL_RECOVERY, 'stable')).toEqual({
      channel: 'stable',
      level: 'updated_stable',
      parkedUntil: null,
    });
    expect(afterUpdate(INITIAL_RECOVERY, 'nightly').level).toBe('updated_nightly');
  });
  it('afterPark and isParked', () => {
    const s = afterPark(INITIAL_RECOVERY, NOW + 1);
    expect(s).toEqual({ channel: 'stable', level: 'parked', parkedUntil: NOW + 1 });
    expect(isParked(s, NOW)).toBe(true);
    expect(isParked(s, NOW + 1)).toBe(false);
    expect(isParked(INITIAL_RECOVERY, NOW)).toBe(false);
  });
  it('afterSuccess keeps the channel', () => {
    const s = afterSuccess(state({ channel: 'nightly', level: 'parked', parkedUntil: NOW }));
    expect(s).toEqual({ channel: 'nightly', level: 'none', parkedUntil: null });
  });
});

describe('isStableNewer', () => {
  it('compares the date part', () => {
    expect(isStableNewer('2025.12.01', '2025.11.20.232945')).toBe(true);
    expect(isStableNewer('2025.11.20.232945', '2025.12.01')).toBe(false);
    expect(isStableNewer('2025.11.20.999999', '2025.11.20.232945')).toBe(false);
  });
  it('is false for garbage', () => {
    expect(isStableNewer('nope', '2025.11.20')).toBe(false);
    expect(isStableNewer('2025.11.20', '')).toBe(false);
  });
});
