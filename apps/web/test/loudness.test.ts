import { describe, expect, it } from 'vitest';
import { integratedLoudness, kWeighting, normalizationGain } from '../src/audio/loudness';

function sine(freq: number, rate: number, seconds: number, amp: number): Float32Array {
  const out = new Float32Array(Math.round(rate * seconds));
  for (let i = 0; i < out.length; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / rate);
  return out;
}

describe('integratedLoudness', () => {
  it('measures a full-scale 997 Hz sine at 48 kHz', () => {
    const l = integratedLoudness([sine(997, 48000, 5, 1)], 48000);
    expect(l).toBeCloseTo(-3.01, 1);
  });

  it('works at 16 kHz and scales with amplitude', () => {
    const full = integratedLoudness([sine(997, 16000, 5, 1)], 16000)!;
    const half = integratedLoudness([sine(997, 16000, 5, 0.5)], 16000)!;
    expect(Math.abs(full + 3.01)).toBeLessThan(0.3);
    expect(Math.abs(half + 9.03)).toBeLessThan(0.3);
  });

  it('sums stereo channels', () => {
    const ch = sine(997, 48000, 5, 1);
    const l = integratedLoudness([ch, ch], 48000)!;
    expect(Math.abs(l)).toBeLessThan(0.15);
  });

  it('returns null for silence', () => {
    expect(integratedLoudness([new Float32Array(48000 * 3)], 48000)).toBeNull();
  });

  it('ignores silence around the signal (gating)', () => {
    const tone = sine(997, 48000, 3, 1);
    const mixed = new Float32Array(48000 * 6);
    mixed.set(tone, 0);
    const a = integratedLoudness([tone], 48000)!;
    const b = integratedLoudness([mixed], 48000)!;
    // Blocks straddling the tone edge pass the relative gate, so allow a little more than 0.2.
    expect(Math.abs(a - b)).toBeLessThan(0.3);
  });

  it('returns null when the audio is shorter than one block', () => {
    expect(integratedLoudness([sine(997, 48000, 0.1, 1)], 48000)).toBeNull();
  });
});

describe('kWeighting', () => {
  it('returns two stages with a unit-gain high-pass numerator', () => {
    const [shelf, hp] = kWeighting(48000);
    expect(shelf.b0).toBeGreaterThan(1);
    expect(hp.b0).toBe(1);
    expect(hp.b1).toBe(-2);
  });
});

describe('normalizationGain', () => {
  it('only cuts, within the limits', () => {
    expect(normalizationGain(-8)).toBeCloseTo(0.316, 3);
    expect(normalizationGain(-30)).toBe(1);
    expect(normalizationGain(-2)).toBeCloseTo(Math.pow(10, -12 / 20), 6);
    expect(normalizationGain(null)).toBe(1);
  });
});
