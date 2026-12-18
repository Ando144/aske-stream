import { LIMITS } from '../index';
import { sanitizeSourcePlaylist } from './text';
import { SPOTIFY_LIMITS, type SourcePlaylist } from './types';

type Unsupported = Extract<SpotifyLinkRef, { kind: 'unsupported' }>['what'];

export type SpotifyLinkRef =
  | { kind: 'playlist'; id: string }
  | { kind: 'short'; code: string } // spotify.link/{code} or spotify.app.link/{code}
  | {
      kind: 'unsupported';
      what: 'album' | 'track' | 'artist' | 'show' | 'episode' | 'user' | 'other';
    };

export type EmbedParse =
  | { ok: true; playlist: SourcePlaylist; maybeTruncated: boolean } // true when tracks.length === 100
  | { ok: false; reason: 'not_found' | 'changed' };

const MAX_TEXT = 2000;
const OPEN_HOST = 'open.spotify.com';
const SHORT_HOSTS = new Set(['spotify.link', 'spotify.app.link']);
const UNSUPPORTED = new Set<string>(['album', 'track', 'artist', 'show', 'episode', 'user']);

// Full URLs are consumed whole, so a Spotify URL nested in another site's query never matches.
const LINK_CANDIDATES =
  /https?:\/\/[^\s"'<>]+|(?<![\w.@/:=-])(?:open\.spotify\.com|spotify\.link|spotify\.app\.link)\/[^\s"'<>]*|(?<!\w)spotify:[a-z]+:[^\s"'<>]+/gi;

export function isSpotifyPlaylistId(id: string): boolean {
  return /^[A-Za-z0-9]{22}$/.test(id);
}

export function isShortLinkCode(code: string): boolean {
  return /^[A-Za-z0-9]{6,32}$/.test(code);
}

export function spotifyEmbedUrl(id: string): string {
  return `https://open.spotify.com/embed/playlist/${id}`;
}

export function spotifyPlaylistUrl(id: string): string {
  return `https://open.spotify.com/playlist/${id}`;
}

export function shortLinkUrl(code: string): string {
  return `https://spotify.link/${code}`;
}

function refFromSegments(segments: string[]): SpotifyLinkRef | null {
  let rest = segments.filter((s) => s !== '');
  while (rest[0] !== undefined && /^(intl-[a-z-]+|embed)$/i.test(rest[0])) rest = rest.slice(1);
  if (rest[0] === 'user' && rest[2] === 'playlist') rest = rest.slice(2);
  const [type, id = ''] = rest;
  if (type === 'playlist') return isSpotifyPlaylistId(id) ? { kind: 'playlist', id } : null;
  const what = type !== undefined && UNSUPPORTED.has(type) ? (type as Unsupported) : 'other';
  return { kind: 'unsupported', what };
}

function parseUrl(raw: string): URL | null {
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    // Not a URL: the caller moves on to the next candidate in the text.
    return null;
  }
}

/** `undefined` means the candidate is not from Spotify, so the search continues. */
function refFromCandidate(candidate: string): SpotifyLinkRef | null | undefined {
  const raw = candidate.replace(/[.,;:!?)\]}»”]+$/, '');
  if (/^spotify:/i.test(raw)) return refFromSegments(raw.split(/[:?]/).slice(1));
  const url = parseUrl(raw);
  if (!url) return undefined;
  if (url.hostname === OPEN_HOST) return refFromSegments(url.pathname.split('/'));
  if (!SHORT_HOSTS.has(url.hostname)) return undefined;
  const code = url.pathname.split('/')[1] ?? '';
  return isShortLinkCode(code) ? { kind: 'short', code } : null;
}

export function parseSpotifyLink(text: string): SpotifyLinkRef | null {
  for (const [candidate] of text.slice(0, MAX_TEXT).matchAll(LINK_CANDIDATES)) {
    const ref = refFromCandidate(candidate);
    if (ref !== undefined) return ref;
  }
  return null;
}

export function findSpotifyPlaylistId(text: string): string | null {
  const plain = text.replace(/\\\//g, '/').replace(/%2F/gi, '/').replace(/%3A/gi, ':');
  const match =
    /(?:(?<![\w.-])open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(?:user\/[^/\s"'<>]+\/)?playlist\/|(?<!\w)spotify:playlist:)([A-Za-z0-9]{22})(?![A-Za-z0-9])/i.exec(
      plain,
    );
  return match?.[1] ?? null;
}

type JsonObject = Record<string, unknown>;

// Iterative on purpose: the JSON comes from a remote page and may be nested very deeply.
function findEntity(root: unknown): JsonObject | null {
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (typeof node !== 'object' || node === null) continue;
    if (!Array.isArray(node) && Array.isArray((node as JsonObject).trackList)) {
      return node as JsonObject;
    }
    const children = Object.values(node);
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  }
  return null;
}

function rawTrack(item: unknown): unknown {
  if (typeof item !== 'object' || item === null) return null;
  const { uri, title, subtitle, duration } = item as JsonObject;
  return {
    title,
    artists: typeof subtitle === 'string' ? subtitle.split(',') : [],
    durationMs: duration,
    spotifyId: typeof uri === 'string' ? /^spotify:track:(.+)$/.exec(uri)?.[1] : undefined,
  };
}

function playlistFromEntity(entity: JsonObject, id: string): SourcePlaylist | null {
  const name = entity.name ?? entity.title;
  const sourceUrl = spotifyPlaylistUrl(id);
  const items = entity.trackList as unknown[];
  if (items.length === 0) {
    const clean = typeof name === 'string' ? name.trim().slice(0, LIMITS.nameMax) : '';
    return clean ? { name: clean, sourceUrl, tracks: [] } : null;
  }
  const tracks = items.slice(0, SPOTIFY_LIMITS.playlistMaxTracks).map(rawTrack);
  return sanitizeSourcePlaylist({ name, sourceUrl, tracks });
}

function parseNextData(html: string): { value: unknown } | null {
  const match = /<script[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (!match?.[1]) return null;
  try {
    return { value: JSON.parse(match[1]) as unknown };
  } catch {
    // Unreadable JSON is reported to the caller as `changed`.
    return null;
  }
}

export function parseSpotifyEmbed(html: string, id: string): EmbedParse {
  const data = parseNextData(html);
  if (!data) return { ok: false, reason: 'changed' };
  const entity = findEntity(data.value);
  if (!entity) return { ok: false, reason: 'not_found' };
  // Counted before sanitizing: dropped items must not hide that the embed hit its cap.
  const rawCount = (entity.trackList as unknown[]).length;
  const playlist = playlistFromEntity(entity, id);
  if (!playlist) return { ok: false, reason: 'changed' };
  return {
    ok: true,
    playlist,
    maybeTruncated: rawCount === SPOTIFY_LIMITS.embedMaxTracks,
  };
}
