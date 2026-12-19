import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import type { LocalTrack } from '../storage/types';
import type { PlayMark } from './types';

export interface LibraryContext {
  /** Main library (no podcasts). */
  tracks: readonly LocalTrack[];
  playlists: readonly { trackIds: readonly string[] }[];
  /** Last 90 days, any order. */
  plays: readonly PlayMark[];
}

const CO_PLAY_WINDOW_MS = 30 * 60 * 1000;
const MAX_PER_ARTIST = 2;
const MIN_SECONDS = 60;
const MAX_SECONDS = 15 * 60;

export const normalizeText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

function coPlayCounts(plays: readonly PlayMark[], seedIds: ReadonlySet<string>) {
  const counts = new Map<string, number>();
  const sorted = [...plays].sort((a, b) => a.startedAt - b.startedAt);
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1];
    const b = sorted[i];
    if (!a || !b) continue;
    if (b.startedAt - a.startedAt >= CO_PLAY_WINDOW_MS || a.trackId === b.trackId) continue;
    const aSeed = seedIds.has(a.trackId);
    const bSeed = seedIds.has(b.trackId);
    if (aSeed === bSeed) continue;
    const other = aSeed ? b.trackId : a.trackId;
    counts.set(other, (counts.get(other) ?? 0) + 1);
  }
  return counts;
}

function sharedPlaylists(ctx: LibraryContext, seedIds: ReadonlySet<string>) {
  const counts = new Map<string, number>();
  for (const playlist of ctx.playlists) {
    if (!playlist.trackIds.some((id) => seedIds.has(id))) continue;
    for (const id of new Set(playlist.trackIds)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

function scoreOf(
  track: LocalTrack,
  artists: ReadonlySet<string>,
  albums: ReadonlySet<string>,
  playlists: Map<string, number>,
  coPlays: Map<string, number>,
): number {
  const artist = normalizeText(track.artist);
  const album = normalizeText(track.album);
  let score = 0;
  if (artist && artists.has(artist)) score += 3;
  if (artist && album && artists.has(artist) && albums.has(`${artist}|${album}`)) score += 2;
  score += Math.min(3, playlists.get(track.id) ?? 0);
  score += Math.min(3, coPlays.get(track.id) ?? 0);
  return score;
}

/** Library songs most related to the seeds, best first (at most 2 per artist). */
export function pickFromLibrary(
  seeds: readonly LocalTrack[],
  ctx: LibraryContext,
  exclude: ReadonlySet<string>,
  limit: number,
): string[] {
  const seedIds = new Set(seeds.map((s) => s.id));
  const artists = new Set(seeds.map((s) => normalizeText(s.artist)).filter(Boolean));
  const albums = new Set(seeds.map((s) => `${normalizeText(s.artist)}|${normalizeText(s.album)}`));
  const playlists = sharedPlaylists(ctx, seedIds);
  const coPlays = coPlayCounts(ctx.plays, seedIds);
  const scored = ctx.tracks
    .filter((t) => !seedIds.has(t.id) && !exclude.has(t.id))
    .map((t) => ({ track: t, score: scoreOf(t, artists, albums, playlists, coPlays) }))
    .filter((c) => c.score >= 1)
    .sort((a, b) => b.score - a.score || (a.track.id < b.track.id ? -1 : 1));
  const perArtist = new Map<string, number>();
  const out: string[] = [];
  for (const { track } of scored) {
    if (out.length >= limit) break;
    const artist = normalizeText(track.artist);
    const used = perArtist.get(artist) ?? 0;
    if (artist && used >= MAX_PER_ARTIST) continue;
    perArtist.set(artist, used + 1);
    out.push(track.id);
  }
  return out;
}

/** YouTube candidates that are new to the user, in input order. */
export function filterYoutube(
  candidates: readonly RelatedVideo[],
  library: readonly LocalTrack[],
  exclude: ReadonlySet<string>,
  limit: number,
): RelatedVideo[] {
  const refs = new Set(library.map((t) => t.sourceRef).filter(Boolean));
  const names = new Set(library.map((t) => `${normalizeText(t.title)}|${normalizeText(t.artist)}`));
  const seen = new Set<string>();
  const perAuthor = new Map<string, number>();
  const out: RelatedVideo[] = [];
  for (const c of candidates) {
    if (out.length >= limit) break;
    if (seen.has(c.id) || exclude.has(c.id) || refs.has(c.id)) continue;
    if (names.has(`${normalizeText(c.title)}|${normalizeText(c.author)}`)) continue;
    if (c.duration !== undefined && (c.duration < MIN_SECONDS || c.duration > MAX_SECONDS)) {
      continue;
    }
    const author = normalizeText(c.author);
    if ((perAuthor.get(author) ?? 0) >= MAX_PER_ARTIST) continue;
    seen.add(c.id);
    perAuthor.set(author, (perAuthor.get(author) ?? 0) + 1);
    out.push(c);
  }
  return out;
}
