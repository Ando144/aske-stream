import { cleanArtist, cleanTitle } from '../youtube';
import { normalizeText } from './text';
import type { Candidate, MatchVerdict, SearchResult, SourceTrack } from './types';

export const MATCH_THRESHOLDS = { sure: 0.8, doubtful: 0.45, sureGap: 0.08 } as const;

// The title gates the score: a right artist and duration must never rescue another song.
const WEIGHTS = { base: 0.45, artist: 0.3, duration: 0.25 } as const;
const UNKNOWN_DURATION_SCORE = 0.7;
const UNKNOWN_ARTIST_SCORE = 0.5;
const DURATION_FULL_SEC = 3;
const DURATION_ZERO_SEC = 30;
const UNWANTED_VARIANT_FACTOR = 0.5;
const ABSENT_VARIANT_FACTOR = 0.6;
const MAX_CANDIDATES = 3;
const EPSILON = 1e-9;

// Each group holds equivalent words, so "live" on Spotify matches "zuzenean" on YouTube.
const VARIANTS: readonly (readonly string[])[] = [
  ['live', 'en directo', 'en vivo', 'zuzenean', 'zuzeneko'],
  ['remix', 'remezcla', 'nahasketa'],
  ['cover'],
  ['karaoke'],
  ['sped up', 'acelerada', 'azkartuta'],
  ['slowed', 'ralentizada', 'moteldua'],
  ['nightcore'],
  ['8d'],
  ['instrumental', 'instrumentala'],
  ['acoustic', 'acustico', 'acustica', 'akustikoa'],
];
const FILLER_WORDS = new Set([
  ...VARIANTS.flat().flatMap((phrase) => phrase.split(' ')),
  ...['official', 'oficial', 'ofiziala', 'video', 'videoclip', 'bideoklipa', 'audio', 'music'],
  ...['lyrics', 'lyric', 'letra', 'letrak', 'visualizer', 'hd', 'hq', '4k', 'remastered'],
]);

const REMASTER = /\bremaster(?:ed|izad[oa])?\b/i;
const VERSION_WORDS =
  /\b(?:remaster\w*|version|versión|bertsioa|official|oficial|video|audio|lyrics?|letra|visualizer|remix|remezcla|live|en directo|en vivo|zuzenean|cover|karaoke|sped up|slowed|nightcore|8d|instrumental\w*|acoustic|acústic[oa]|akustikoa|mono|stereo|edit)\b/i;
const VERSION_SUFFIX =
  /\b(?:remaster\w*|version|versión|bertsioa|remix|remezcla|en directo|en vivo|zuzenean|mono|stereo|radio edit)\b|^live(?:\s+(?:at|in|from)\b.*|\s*\d{4}.*)?$/i;
const BRACKETED = /\s*[([]([^()[\]]*)[)\]]/g;
const BRACKETED_FEAT = /\s*[([]\s*(?:feat|ft|featuring)\b[^()[\]]*[)\]]/gi;
const BARE_FEAT = /\s+(?:feat\.|ft\.|featuring\s).*?(?=\s+[-–—]\s+|[([]|$)/gi;
const DASH = /\s+[-–—]\s+/;

function stripFeat(title: string): string {
  return title.replace(BRACKETED_FEAT, '').replace(BARE_FEAT, '');
}

function stripDashSuffixes(title: string, unwanted: RegExp): string {
  const [head = '', ...rest] = title.split(DASH);
  return [head, ...rest.filter((part) => !unwanted.test(part))].join(' - ');
}

function stripBrackets(title: string, unwanted: RegExp): string {
  return title.replace(BRACKETED, (group, inner: string) => (unwanted.test(inner) ? '' : group));
}

export function searchQueryFor(t: SourceTrack): string {
  const title = stripDashSuffixes(stripBrackets(stripFeat(t.title), REMASTER), REMASTER);
  return [t.artists[0] ?? '', title.trim() || t.title].join(' ').trim();
}

function tokens(text: string): string[] {
  const normalized = normalizeText(text);
  return normalized ? normalized.split(' ') : [];
}

function coreTokens(title: string): string[] {
  const bare = stripDashSuffixes(stripBrackets(stripFeat(title), VERSION_WORDS), VERSION_SUFFIX);
  return tokens(cleanTitle(bare));
}

function dice(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared++;
  return (2 * shared) / (a.size + b.size);
}

function titleScore(t: SourceTrack, r: SearchResult): number {
  const wanted = new Set(coreTokens(t.title));
  const extras = new Set([...FILLER_WORDS, ...t.artists.flatMap(tokens)]);
  const found = coreTokens(r.title).filter((token) => wanted.has(token) || !extras.has(token));
  return dice(wanted, new Set(found));
}

function containsPhrase(normalized: string, phrase: string): boolean {
  return ` ${normalized} `.includes(` ${phrase} `);
}

function artistScore(t: SourceTrack, r: SearchResult): number {
  const artists = t.artists.map(normalizeText).filter((artist) => artist !== '');
  if (artists.length === 0) return UNKNOWN_ARTIST_SCORE;
  const author = normalizeText(cleanArtist(r.author));
  const title = normalizeText(r.title);
  const found = artists.some(
    (artist) =>
      containsPhrase(author, artist) ||
      containsPhrase(title, artist) ||
      // Channel names often drop the spaces: "BerriTxarrakVEVO".
      author.replace(/ /g, '') === artist.replace(/ /g, ''),
  );
  return found ? 1 : 0;
}

function durationScore(t: SourceTrack, r: SearchResult): number {
  if (!t.durationMs || !r.duration) return UNKNOWN_DURATION_SCORE;
  const diff = Math.abs(t.durationMs / 1000 - r.duration);
  if (diff <= DURATION_FULL_SEC) return 1;
  return Math.max(0, (DURATION_ZERO_SEC - diff) / (DURATION_ZERO_SEC - DURATION_FULL_SEC));
}

function variantFactor(t: SourceTrack, r: SearchResult): number {
  const original = normalizeText([t.title, ...t.artists].join(' '));
  const candidate = normalizeText(r.title);
  let factor = 1;
  for (const group of VARIANTS) {
    const inOriginal = group.some((phrase) => containsPhrase(original, phrase));
    const inCandidate = group.some((phrase) => containsPhrase(candidate, phrase));
    if (inCandidate && !inOriginal) factor = Math.min(factor, UNWANTED_VARIANT_FACTOR);
    if (inOriginal && !inCandidate) factor = Math.min(factor, ABSENT_VARIANT_FACTOR);
  }
  return factor;
}

export function scoreCandidate(t: SourceTrack, r: SearchResult): number {
  const support =
    WEIGHTS.base + WEIGHTS.artist * artistScore(t, r) + WEIGHTS.duration * durationScore(t, r);
  return Math.min(1, titleScore(t, r) * support * variantFactor(t, r));
}

function toCandidate(t: SourceTrack, r: SearchResult): Candidate {
  return {
    videoId: r.id,
    title: r.title,
    author: r.author,
    ...(r.duration === undefined ? {} : { durationSec: r.duration }),
    thumbnail: r.thumbnail,
    score: scoreCandidate(t, r),
  };
}

export function judgeResults(t: SourceTrack, results: readonly SearchResult[]): MatchVerdict {
  const ranked = results
    .filter((r) => r.kind === 'video')
    .map((r) => toCandidate(t, r))
    .sort((a, b) => b.score - a.score);
  const [best, second] = ranked;
  if (!best || best.score < MATCH_THRESHOLDS.doubtful) return { kind: 'missing' };
  const gap = best.score - (second?.score ?? 0);
  if (best.score >= MATCH_THRESHOLDS.sure && gap >= MATCH_THRESHOLDS.sureGap - EPSILON) {
    return { kind: 'sure', pick: best };
  }
  const candidates = ranked
    .filter((c) => c.score >= MATCH_THRESHOLDS.doubtful)
    .slice(0, MAX_CANDIDATES);
  return { kind: 'doubtful', candidates };
}
