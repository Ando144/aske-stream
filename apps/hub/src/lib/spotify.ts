import type { SpotifyShortLink } from '@aske/shared/hub';
import {
  findSpotifyPlaylistId,
  parseSpotifyEmbed,
  shortLinkUrl,
  spotifyEmbedUrl,
} from '@aske/shared/spotify/link';
import type { SourcePlaylist } from '@aske/shared/spotify/types';
import { HubHttpError } from './http';

const TIMEOUT_MS = 8000;
const EMBED_MAX_BYTES = 2 * 1024 * 1024;
const SHORT_MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 5;

// Spotify serves a different (or no) page to clients that do not look like a browser.
const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en',
};

function notFound(): HubHttpError {
  return new HubHttpError(404, 'spotify_not_found', 'Playlist not found or private');
}

function unavailable(detail: unknown): HubHttpError {
  // The user only gets the generic 502; the detail stays in the server log.
  console.error('Spotify read failed', detail);
  return new HubHttpError(502, 'spotify_unavailable', 'Spotify could not be read');
}

async function request(url: string, redirect: 'follow' | 'manual' = 'follow'): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: BROWSER_HEADERS,
      redirect,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw unavailable(err);
  }
  if (res.ok || (redirect === 'manual' && isRedirect(res))) return res;
  await res.body?.cancel();
  throw res.status === 404 ? notFound() : unavailable(`HTTP ${res.status} from ${url}`);
}

function isRedirect(res: Response): boolean {
  return res.status >= 300 && res.status < 400 && res.headers.has('Location');
}

function isAllowedShortHost(url: URL): boolean {
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  return (
    host === 'open.spotify.com' ||
    host === 'spotify.link' ||
    host === 'spotify.app.link' ||
    host.endsWith('.spotify.link')
  );
}

/** Follows redirects by hand so a short link can never send the Hub to a foreign host. */
async function followShortLink(start: string): Promise<{ res: Response; finalUrl: string }> {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await request(current, 'manual');
    if (!isRedirect(res)) return { res, finalUrl: current };
    await res.body?.cancel();
    const next = new URL(res.headers.get('Location') ?? '', current);
    if (!isAllowedShortHost(next)) throw notFound();
    current = next.toString();
  }
  throw notFound();
}

async function readText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return '';
  const reader = (res.body as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      size += chunk.value.byteLength;
      if (size > maxBytes) break;
      text += decoder.decode(chunk.value, { stream: true });
    }
  } catch (err) {
    throw unavailable(err);
  }
  if (size > maxBytes) {
    await reader.cancel();
    throw unavailable(`Body over ${maxBytes} bytes from ${res.url}`);
  }
  return text + decoder.decode();
}

export async function readSpotifyPlaylist(
  id: string,
): Promise<{ playlist: SourcePlaylist; maybeTruncated: boolean }> {
  const res = await request(spotifyEmbedUrl(id));
  const parsed = parseSpotifyEmbed(await readText(res, EMBED_MAX_BYTES), id);
  if (parsed.ok) return { playlist: parsed.playlist, maybeTruncated: parsed.maybeTruncated };
  throw parsed.reason === 'not_found' ? notFound() : unavailable(`Unknown embed format for ${id}`);
}

export async function resolveShortLink(code: string): Promise<SpotifyShortLink> {
  const { res, finalUrl } = await followShortLink(shortLinkUrl(code));
  const fromUrl = findSpotifyPlaylistId(finalUrl);
  if (fromUrl) {
    await res.body?.cancel();
    return { id: fromUrl };
  }
  const id = findSpotifyPlaylistId(await readText(res, SHORT_MAX_BYTES));
  if (!id) throw notFound();
  return { id };
}
