import { getDb } from '../offline/db';
import type { LyricsResult } from './lrclib';

/** Raise it when the matching rules change, so synced lyrics picked by older rules are looked up again. */
export const LYRICS_MATCHER_VERSION = 2;
export const LYRICS_MISS_TTL_MS = 7 * 24 * 3600 * 1000;

/** `result: null` means LRCLIB had nothing for this song. */
export interface CachedLyrics {
  trackId: string;
  fetchedAt: number;
  result: LyricsResult | null;
  matcher?: number;
}

export function isCacheFresh(entry: CachedLyrics, now: number): boolean {
  if (entry.result?.synced && entry.matcher !== LYRICS_MATCHER_VERSION) return false;
  if (entry.result !== null) return true;
  return now - entry.fetchedAt < LYRICS_MISS_TTL_MS;
}

export async function readLyrics(trackId: string): Promise<CachedLyrics | undefined> {
  try {
    return await (await getDb()).get('lyrics', trackId);
  } catch (err) {
    console.warn('Could not read cached lyrics', err);
    return undefined;
  }
}

export async function writeLyrics(entry: CachedLyrics): Promise<void> {
  try {
    await (await getDb()).put('lyrics', entry);
  } catch (err) {
    console.warn('Could not cache lyrics', err);
  }
}

export async function clearLyrics(): Promise<void> {
  try {
    await (await getDb()).clear('lyrics');
  } catch (err) {
    console.warn('Could not clear cached lyrics', err);
  }
}
