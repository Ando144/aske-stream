import { parseLrc, type LrcLine } from './lrc';

export const LRCLIB_BASE = 'https://lrclib.net/api';
const DURATION_TOLERANCE_SEC = 2;

export interface LyricsQuery {
  title: string;
  artist: string;
  album: string;
  durationSec: number;
}

export interface LyricsResult {
  synced: LrcLine[] | null;
  plain: string | null;
  instrumental: boolean;
}

export class LyricsNetworkError extends Error {}

interface LrclibRecord {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  instrumental?: boolean;
  duration?: number;
  artistName?: string;
}

const NOISE =
  'official\\s+(?:music\\s+)?video|official\\s+audio|official\\s+lyric\\s+video|music\\s+video|lyric\\s+video|lyrics?|audio|visuali[sz]er|hd|4k|remaster(?:ed)?(?:\\s+\\d{4})?';
const BRACKETED_NOISE = new RegExp(`\\s*[(\\[]\\s*(?:${NOISE})\\s*[)\\]]`, 'gi');

export function cleanTitle(title: string): string {
  const cleaned = title
    .replace(BRACKETED_NOISE, '')
    .replace(/\s*\|.*$/, '')
    .replace(/\s+(?:ft|feat)\.?\s+.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || title;
}

export function cleanArtist(artist: string): string {
  const cleaned = artist
    .replace(/\s+-\s+Topic$/i, '')
    .replace(/\s*VEVO$/i, '')
    .split(/\s+&\s+|,\s+|\s+x\s+|\s+feat\.?\s+/i)[0]!
    .trim();
  return cleaned || artist;
}

function toResult(rec: LrclibRecord): LyricsResult | null {
  const synced = rec.syncedLyrics ? parseLrc(rec.syncedLyrics) : [];
  const plain = rec.plainLyrics?.trim() ? rec.plainLyrics : null;
  const instrumental = rec.instrumental === true;
  if (synced.length === 0 && !plain && !instrumental) return null;
  return { synced: synced.length > 0 ? synced : null, plain, instrumental };
}

async function readJson<T>(res: Response): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch (err) {
    throw new LyricsNetworkError('LRCLIB sent an unreadable answer', { cause: err });
  }
}

async function request(
  url: string,
  fetchFn: typeof fetch,
  signal?: AbortSignal,
): Promise<Response> {
  try {
    return await fetchFn(url, { signal });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new LyricsNetworkError('LRCLIB is unreachable', { cause: err });
  }
}

function pickClosest(list: LrclibRecord[], q: LyricsQuery, artist: string): LrclibRecord | null {
  if (!(q.durationSec > 0)) {
    const wanted = artist.toLowerCase();
    return list.find((r) => r.artistName?.toLowerCase() === wanted) ?? null;
  }
  let best: LrclibRecord | null = null;
  let bestGap = Infinity;
  for (const r of list) {
    const gap = Math.abs((r.duration ?? Infinity) - q.durationSec);
    if (gap <= DURATION_TOLERANCE_SEC && gap < bestGap) {
      best = r;
      bestGap = gap;
    }
  }
  return best;
}

export async function fetchLyrics(
  q: LyricsQuery,
  fetchFn: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<LyricsResult | null> {
  const title = cleanTitle(q.title);
  const artist = cleanArtist(q.artist);
  const params = new URLSearchParams({ track_name: title, artist_name: artist });
  if (q.album) params.set('album_name', q.album);
  if (q.durationSec > 0) params.set('duration', String(Math.round(q.durationSec)));

  const res = await request(`${LRCLIB_BASE}/get?${params}`, fetchFn, signal);
  if (res.ok) return toResult(await readJson<LrclibRecord>(res));
  if (res.status !== 404) throw new LyricsNetworkError(`LRCLIB answered ${res.status}`);

  const search = new URLSearchParams({ q: `${title} ${artist}` });
  const sres = await request(`${LRCLIB_BASE}/search?${search}`, fetchFn, signal);
  if (!sres.ok) throw new LyricsNetworkError(`LRCLIB search answered ${sres.status}`);
  const match = pickClosest(await readJson<LrclibRecord[]>(sres), q, artist);
  return match ? toResult(match) : null;
}
