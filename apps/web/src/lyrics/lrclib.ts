import { parseLrc, type LrcLine } from './lrc';

export const LRCLIB_BASE = 'https://lrclib.net/api';
export const LRCLIB_CLIENT = 'Aske Stream (https://github.com/Ando144/aske-stream)';
const MAX_VARIANTS = 3;
/** Synced candidates whose first line starts this close to each other agree on the timing. */
const CONSENSUS_AGREE_SEC = 1.5;
/** The chosen version is suspect when it starts this far from the agreeing group. */
const CONSENSUS_DRIFT_SEC = 2;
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

const NOISE = [
  'official\\s+(?:music\\s+)?video',
  'official\\s+audio',
  'official\\s+lyric\\s+video',
  'music\\s+video',
  'lyric\\s+video',
  'lyrics?',
  'audio',
  'visuali[sz]er',
  'hd',
  '4k',
  'remaster(?:ed)?(?:\\s+\\d{4})?',
  'video\\s+oficial',
  'videoclip\\s+oficial',
  'v[ií]deo\\s+clip\\s+oficial',
  'audio\\s+oficial',
  'letra(?:\\s+oficial)?',
  '(?:feat|ft|featuring|with|con)\\.?\\s+[^)\\]]+',
].join('|');
const BRACKETED_NOISE = new RegExp(`\\s*[(\\[]\\s*(?:${NOISE})\\s*[)\\]]`, 'gi');
const TRAILING_VERSION =
  /\s+-\s+(?:\d{4}\s+)?(?:remaster(?:ed)?(?:\s+\d{4})?|radio\s+edit|single\s+version)\s*$/i;
const EDGE_QUOTES = /^["\u201C\u201D\u00AB\u00BB]+|["\u201C\u201D\u00AB\u00BB]+$/g;
const EMOJI = /[\p{Extended_Pictographic}\uFE0F]/gu;
const TRAILING_BRACKETS = /\s*[(\[][^()\[\]]*[)\]]\s*$/;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** `Artist - Title` pieces when the title repeats the artist, else null. */
function splitArtistPrefix(title: string): { left: string; right: string } | null {
  const at = title.indexOf(' - ');
  if (at <= 0) return null;
  const left = title.slice(0, at).trim();
  const right = title.slice(at + 3).trim();
  return left && right ? { left, right } : null;
}

export function cleanTitle(title: string, artist?: string): string {
  let cleaned = title
    .replace(EMOJI, '')
    .replace(BRACKETED_NOISE, '')
    .replace(/\s*\|.*$/, '')
    .replace(TRAILING_VERSION, '')
    .replace(/\s+(?:ft|feat)\.?\s+.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(EDGE_QUOTES, '')
    .trim();
  const parts = artist ? splitArtistPrefix(cleaned) : null;
  if (parts && normalize(parts.left) === normalize(cleanArtist(artist!))) cleaned = parts.right;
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
    return await fetchFn(url, { signal, headers: { 'Lrclib-Client': LRCLIB_CLIENT } });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new LyricsNetworkError('LRCLIB is unreachable', { cause: err });
  }
}

interface Variant {
  title: string;
  artist: string;
}

/** Search spellings in order, without repeats: cleaned, without trailing brackets, split `A - B`. */
export function titleVariants(title: string, artist: string): Variant[] {
  const cleanedArtist = cleanArtist(artist);
  const cleaned = cleanTitle(title, artist);
  const out: Variant[] = [{ title: cleaned, artist: cleanedArtist }];
  const bare = cleaned.replace(TRAILING_BRACKETS, '').trim();
  if (bare) out.push({ title: bare, artist: cleanedArtist });
  const parts = splitArtistPrefix(cleaned);
  if (parts) out.push({ title: parts.right, artist: cleanArtist(parts.left) });
  const seen = new Set<string>();
  return out
    .filter((v) => {
      const key = `${normalize(v.title)}|${normalize(v.artist)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_VARIANTS);
}

/**
 * `starts` are the first-line starts (seconds) of the synced candidates, closest in length first;
 * `chosen` is the start of the version picked so far. Returns the candidate to use instead when at
 * least two others agree with each other and the chosen one drifts away from them, else -1.
 */
export function pickByConsensus(starts: number[], chosen: number): number {
  let best: number[] = [];
  starts.forEach((start) => {
    const group = starts
      .map((other, j) => ({ other, j }))
      .filter(({ other }) => Math.abs(other - start) <= CONSENSUS_AGREE_SEC)
      .map(({ j }) => j);
    if (group.length > best.length) best = group;
  });
  if (best.length < 2) return -1;
  const near = best.some((i) => Math.abs(starts[i]! - chosen) <= CONSENSUS_DRIFT_SEC);
  return near ? -1 : best[0]!;
}

function firstLineStart(result: LyricsResult): number {
  const line = result.synced?.find((l) => l.text.trim() !== '');
  return (line ?? result.synced?.[0])!.timeMs / 1000;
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

async function searchCandidates(
  v: Variant,
  q: LyricsQuery,
  fetchFn: typeof fetch,
  signal?: AbortSignal,
): Promise<LyricsResult[]> {
  const search = new URLSearchParams({ q: `${v.title} ${v.artist}` });
  const res = await request(`${LRCLIB_BASE}/search?${search}`, fetchFn, signal);
  if (!res.ok) throw new LyricsNetworkError(`LRCLIB search answered ${res.status}`);
  return rankCandidates(await readJson<LrclibRecord[]>(res), q, v.artist)
    .map((r) => toResult(r, q.durationSec))
    .filter((r): r is LyricsResult => r !== null);
}

/** A synced /get hit is double-checked once against /search: a lone stray timing loses to a group. */
async function checkConsensus(
  direct: LyricsResult,
  v: Variant,
  q: LyricsQuery,
  fetchFn: typeof fetch,
  signal?: AbortSignal,
): Promise<LyricsResult> {
  if (!direct.synced) return direct;
  let found: LyricsResult[];
  try {
    found = (await searchCandidates(v, q, fetchFn, signal)).filter((r) => r.synced);
  } catch (err) {
    if (signal?.aborted || !(err instanceof LyricsNetworkError)) throw err;
    return direct;
  }
  const index = pickByConsensus(found.map(firstLineStart), firstLineStart(direct));
  return index >= 0 ? found[index]! : direct;
}

async function lookUpVariant(
  v: Variant,
  q: LyricsQuery,
  fetchFn: typeof fetch,
  signal?: AbortSignal,
): Promise<LyricsResult | null> {
  const params = new URLSearchParams({ track_name: v.title, artist_name: v.artist });
  if (q.album) params.set('album_name', q.album);
  if (q.durationSec > 0) params.set('duration', String(Math.round(q.durationSec)));
  const res = await request(`${LRCLIB_BASE}/get?${params}`, fetchFn, signal);
  let direct: LyricsResult | null = null;
  if (res.ok) {
    direct = toResult(await readJson<LrclibRecord>(res), q.durationSec);
    if (direct?.instrumental) return direct;
    if (direct?.synced) return checkConsensus(direct, v, q, fetchFn, signal);
  } else if (res.status !== 404) {
    throw new LyricsNetworkError(`LRCLIB answered ${res.status}`);
  }
  return bestResult([direct, ...(await searchCandidates(v, q, fetchFn, signal))]);
}

export async function fetchLyrics(
  q: LyricsQuery,
  fetchFn: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<LyricsResult | null> {
  let fallback: LyricsResult | null = null;
  for (const variant of titleVariants(q.title, q.artist)) {
    const result = await lookUpVariant(variant, q, fetchFn, signal);
    if (result?.synced || result?.instrumental) return result;
    fallback ??= result;
  }
  return fallback;
}
