import { parseLrc, type LrcLine } from './lrc';

export const LRCLIB_BASE = 'https://lrclib.net/api';
const DURATION_TOLERANCE_SEC = 3;
/** Synced lines may not run past the end of the song by more than this. */
const SYNC_OVERRUN_SEC = 3;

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

/**
 * Lines stamped after the end of the song come from a stretched or different recording:
 * they would run behind the music, so only the plain text is kept.
 */
function toResult(rec: LrclibRecord, durationSec: number): LyricsResult | null {
  let synced = rec.syncedLyrics ? parseLrc(rec.syncedLyrics) : [];
  const last = synced[synced.length - 1];
  if (last && durationSec > 0 && last.timeMs / 1000 > durationSec + SYNC_OVERRUN_SEC) synced = [];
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

/** Candidates that could be this recording, the closest in length first. */
function rankCandidates(list: LrclibRecord[], q: LyricsQuery, artist: string): LrclibRecord[] {
  if (!(q.durationSec > 0)) {
    const wanted = artist.toLowerCase();
    return list.filter((r) => r.artistName?.toLowerCase() === wanted);
  }
  const gap = (r: LrclibRecord) => Math.abs((r.duration ?? Infinity) - q.durationSec);
  return list.filter((r) => gap(r) <= DURATION_TOLERANCE_SEC).sort((a, b) => gap(a) - gap(b));
}

/** Prefers a version whose lines follow the song, then any text at all. */
function bestResult(results: (LyricsResult | null)[]): LyricsResult | null {
  const found = results.filter((r): r is LyricsResult => r !== null);
  return found.find((r) => r.synced) ?? found[0] ?? null;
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
  let direct: LyricsResult | null = null;
  if (res.ok) {
    direct = toResult(await readJson<LrclibRecord>(res), q.durationSec);
    if (direct?.synced || direct?.instrumental) return direct;
  } else if (res.status !== 404) {
    throw new LyricsNetworkError(`LRCLIB answered ${res.status}`);
  }

  const search = new URLSearchParams({ q: `${title} ${artist}` });
  const sres = await request(`${LRCLIB_BASE}/search?${search}`, fetchFn, signal);
  if (!sres.ok) throw new LyricsNetworkError(`LRCLIB search answered ${sres.status}`);
  const candidates = rankCandidates(await readJson<LrclibRecord[]>(sres), q, artist);
  return bestResult([direct, ...candidates.map((r) => toResult(r, q.durationSec))]);
}
