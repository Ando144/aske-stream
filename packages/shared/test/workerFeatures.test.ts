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
    expect(missingWorkerFeatures('0.16.0')).toEqual(['audioSites', 'sessions', 'stationImage']);
  });

  it('is empty for current and unknown versions', () => {
    expect(missingWorkerFeatures('0.27.0')).toEqual([]);
    expect(missingWorkerFeatures(null)).toEqual([]);
  });

  it('asks for 0.21.0 to manage sessions', () => {
    expect(workerHas('0.20.1', 'sessions')).toBe(false);
    expect(workerHas('0.21.0', 'sessions')).toBe(true);
  });

  it('asks for 0.27.0 to keep a photo on a station', () => {
    expect(workerHas('0.26.0', 'stationImage')).toBe(false);
    expect(workerHas('0.27.0', 'stationImage')).toBe(true);
  });

  it('keeps the display order', () => {
    expect(missingWorkerFeatures('0.0.0')).toEqual([...WORKER_FEATURES]);
  });
});
