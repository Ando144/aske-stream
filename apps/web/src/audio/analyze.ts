import { getDb } from '../offline/db';
import { integratedLoudness } from './loudness';

const MAX_BYTES = 40 * 1024 * 1024;

/** True only for sources already on the device (blob: URLs). Never measure anything else. */
export function canMeasure(src: string): boolean {
  return src.startsWith('blob:');
}

/** undefined = never measured; null = measured but silent/unmeasurable. */
export async function cachedLoudness(trackId: string): Promise<number | null | undefined> {
  try {
    const row = await (await getDb()).get('loudness', trackId);
    return row ? row.lufs : undefined;
  } catch (err) {
    console.warn('Could not read cached loudness', err);
    return undefined;
  }
}

async function measure(src: string): Promise<number | null> {
  if (typeof OfflineAudioContext === 'undefined') return null;
  const blob = await (await fetch(src)).blob();
  if (blob.size > MAX_BYTES) return null;
  const ctx = new OfflineAudioContext(2, 1, 16000);
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) =>
    decoded.getChannelData(i),
  );
  return integratedLoudness(channels, decoded.sampleRate);
}

let queue: Promise<unknown> = Promise.resolve();

/** One measurement at a time, so decoding never piles up memory. */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

async function measureAndStore(trackId: string, src: string): Promise<number | null> {
  try {
    const lufs = await measure(src);
    if (lufs === null) return null;
    await (await getDb()).put('loudness', { trackId, lufs, measuredAt: Date.now() });
    return lufs;
  } catch (err) {
    // Not stored on purpose: it is retried another day.
    console.warn('Could not measure loudness', err);
    return null;
  }
}

/** Cached LUFS if known; otherwise measures only when the source is already on the device. */
export async function loudnessFor(trackId: string, src: string): Promise<number | null> {
  const cached = await cachedLoudness(trackId);
  if (cached !== undefined) return cached;
  if (!canMeasure(src)) return null;
  return enqueue(() => measureAndStore(trackId, src));
}
