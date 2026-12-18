export const TARGET_LUFS = -18;
export const MAX_CUT_DB = 12;

export interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

const BLOCK_S = 0.4;
const STEP_S = 0.1;
const ABSOLUTE_GATE = -70;
const RELATIVE_GATE = 10;
const OFFSET = -0.691;

/** Two K-weighting stages (shelf, high-pass) for any sample rate (libebur128 formulas). */
export function kWeighting(sampleRate: number): [Biquad, Biquad] {
  const shelfF0 = 1681.974450955533;
  const shelfQ = 0.7071752369554196;
  const vh = Math.pow(10, 3.999843853973347 / 20);
  const vb = Math.pow(vh, 0.4996667741545416);
  let k = Math.tan((Math.PI * shelfF0) / sampleRate);
  const a0 = 1 + k / shelfQ + k * k;
  const shelf: Biquad = {
    b0: (vh + (vb * k) / shelfQ + k * k) / a0,
    b1: (2 * (k * k - vh)) / a0,
    b2: (vh - (vb * k) / shelfQ + k * k) / a0,
    a1: (2 * (k * k - 1)) / a0,
    a2: (1 - k / shelfQ + k * k) / a0,
  };

  const hpQ = 0.5003270373238773;
  k = Math.tan((Math.PI * 38.13547087602444) / sampleRate);
  const d = 1 + k / hpQ + k * k;
  const highPass: Biquad = {
    b0: 1,
    b1: -2,
    b2: 1,
    a1: (2 * (k * k - 1)) / d,
    a2: (1 - k / hpQ + k * k) / d,
  };
  return [shelf, highPass];
}

function applyBiquad(x: Float32Array | Float64Array, f: Biquad): Float64Array {
  const y = new Float64Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i] ?? 0;
    const v = f.b0 * xi + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x2 = x1;
    x1 = xi;
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

/** Prefix sums of squared K-weighted samples, so any block mean is O(1). */
function squaredPrefix(channel: Float32Array, stages: [Biquad, Biquad]): Float64Array {
  const filtered = applyBiquad(applyBiquad(channel, stages[0]), stages[1]);
  const sums = new Float64Array(filtered.length + 1);
  for (let i = 0; i < filtered.length; i++) {
    const v = filtered[i] ?? 0;
    sums[i + 1] = (sums[i] ?? 0) + v * v;
  }
  return sums;
}

function blockPowers(prefixes: Float64Array[], sampleRate: number): number[] {
  const size = Math.round(BLOCK_S * sampleRate);
  const step = Math.round(STEP_S * sampleRate);
  const length = (prefixes[0]?.length ?? 1) - 1;
  const powers: number[] = [];
  for (let start = 0; start + size <= length; start += step) {
    let power = 0;
    for (const p of prefixes) power += ((p[start + size] ?? 0) - (p[start] ?? 0)) / size;
    powers.push(power);
  }
  return powers;
}

const toLufs = (power: number): number => OFFSET + 10 * Math.log10(power);

function meanPower(powers: number[]): number {
  return powers.reduce((a, b) => a + b, 0) / powers.length;
}

/** Integrated loudness in LUFS; null when everything is gated out (silence). */
export function integratedLoudness(channels: Float32Array[], sampleRate: number): number | null {
  if (channels.length === 0) return null;
  const stages = kWeighting(sampleRate);
  const prefixes = channels.map((c) => squaredPrefix(c, stages));
  const powers = blockPowers(prefixes, sampleRate);
  const aboveAbsolute = powers.filter((p) => p > 0 && toLufs(p) > ABSOLUTE_GATE);
  if (aboveAbsolute.length === 0) return null;
  const relativeGate = toLufs(meanPower(aboveAbsolute)) - RELATIVE_GATE;
  const gated = aboveAbsolute.filter((p) => toLufs(p) > relativeGate);
  if (gated.length === 0) return null;
  return toLufs(meanPower(gated));
}

/** Linear factor for audio.volume: only cuts loud songs, never boosts. */
export function normalizationGain(lufs: number | null): number {
  if (lufs === null || !Number.isFinite(lufs)) return 1;
  const gain = Math.pow(10, (TARGET_LUFS - lufs) / 20);
  const min = Math.pow(10, -MAX_CUT_DB / 20);
  return Math.min(1, Math.max(min, gain));
}
