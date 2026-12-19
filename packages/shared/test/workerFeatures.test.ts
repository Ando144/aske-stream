import { describe, expect, it } from 'vitest';
import { missingWorkerFeatures, WORKER_FEATURES, workerHas } from '../src/workerFeatures';

describe('workerHas', () => {
  it('compares against the minimum version', () => {
    expect(workerHas('0.9.4', 'searchMore')).toBe(false);
    expect(workerHas('0.9.5', 'searchMore')).toBe(true);
  });

  it('treats an unknown version as having everything', () => {
    expect(workerHas(null, 'audioSites')).toBe(true);
  });

  it('treats invalid text as 0.0.0', () => {
    expect(workerHas('hola', 'pairing')).toBe(false);
  });
});

describe('missingWorkerFeatures', () => {
  it('lists what a 0.16.0 Worker lacks', () => {
    expect(missingWorkerFeatures('0.16.0')).toEqual(['audioSites']);
  });

  it('is empty for current and unknown versions', () => {
    expect(missingWorkerFeatures('0.18.0')).toEqual([]);
    expect(missingWorkerFeatures(null)).toEqual([]);
  });

  it('keeps the display order', () => {
    expect(missingWorkerFeatures('0.0.0')).toEqual([...WORKER_FEATURES]);
  });
});
