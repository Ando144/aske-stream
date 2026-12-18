import type { CreatedDeviceLink, DeviceLinkStatus } from '@aske/shared/deviceLink';
import type {
  ClaimedParcel,
  CreatedJam,
  CreatedParcel,
  ParcelStatus,
  CreatedList,
  HubErrorCode,
  HubSong,
  JamInfo,
  SharedList,
  SpotifyParcelRequest,
  SpotifyShortLink,
} from '@aske/shared/hub';
import { sanitizeHubSong, sanitizeParcelName } from '@aske/shared/hub';
import { sanitizeParcelPlaylist, sanitizeSourcePlaylist } from '@aske/shared/spotify/text';
import type { ParcelPlaylist, SourcePlaylist } from '@aske/shared/spotify/types';
import type { PlaylistPage, SearchPage, SearchResult } from '@aske/shared/youtube';
import { HUB_URL } from '../config';
import type { Language } from '../i18n';

export class HubError extends Error {
  constructor(
    readonly code: HubErrorCode | 'network' | 'unavailable',
    readonly status: number,
    message: string = code,
  ) {
    super(message);
    this.name = 'HubError';
  }
}

export function hubAvailable(): boolean {
  return HUB_URL !== '';
}

const hubBase = () => HUB_URL.replace(/\/+$/, '');

interface HubRequest {
  method?: string;
  json?: unknown;
  headers?: Record<string, string>;
  /** Binary upload; its type becomes the Content-Type. */
  body?: Blob;
}

async function readError(res: Response): Promise<HubError> {
  const body = (await res.json().catch(() => null)) as {
    error?: HubErrorCode;
    message?: string;
  } | null;
  return new HubError(body?.error ?? 'internal_error', res.status, body?.message);
}

async function hubRequest(path: string, opts: HubRequest): Promise<Response> {
  if (!hubAvailable()) throw new HubError('unavailable', 0);
  const headers = new Headers(opts.headers);
  let body: string | Blob | undefined = opts.body;
  if (opts.body?.type) headers.set('Content-Type', opts.body.type);
  if (opts.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(opts.json);
  }
  try {
    return await fetch(`${hubBase()}/hub/v1${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body,
    });
  } catch {
    throw new HubError('network', 0);
  }
}

export async function hubFetch<T>(path: string, opts: HubRequest = {}): Promise<T> {
  const res = await hubRequest(path, opts);
  if (!res.ok) throw await readError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** For binary answers such as photos; null when the Hub has none. */
export async function hubFetchBlob(path: string, opts: HubRequest = {}): Promise<Blob | null> {
  const res = await hubRequest(path, opts);
  if (res.status === 404) return null;
  if (!res.ok) throw await readError(res);
  try {
    return await res.blob();
  } catch {
    throw new HubError('network', res.status);
  }
}

export function createSharedList(name: string, songs: HubSong[]): Promise<CreatedList> {
  return hubFetch('/lists', { method: 'POST', json: { name, songs } });
}

function cleanSongs(raw: unknown): HubSong[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(sanitizeHubSong).filter((song): song is HubSong => song !== null);
}

// Anything coming from the Hub is trimmed to our limits before the app uses it.
export async function getSharedList(id: string): Promise<SharedList> {
  const list = await hubFetch<SharedList>(`/lists/${encodeURIComponent(id)}`);
  return { ...list, name: sanitizeParcelName(list.name), songs: cleanSongs(list.songs) };
}

export function deleteSharedList(id: string, deleteKey: string): Promise<void> {
  return hubFetch(`/lists/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'X-Delete-Key': deleteKey },
  });
}

export function createJam(hostName: string): Promise<CreatedJam> {
  return hubFetch('/jams', { method: 'POST', json: { hostName } });
}

export function getJam(code: string): Promise<JamInfo> {
  return hubFetch(`/jams/${encodeURIComponent(code)}`);
}

export async function searchInJam(
  code: string,
  q: string,
  lang: Language,
): Promise<SearchResult[]> {
  const query = new URLSearchParams({ q, lang });
  const res = await hubFetch<{ results: SearchResult[] }>(
    `/jams/${encodeURIComponent(code)}/search?${query}`,
  );
  return res.results;
}

export function createDeviceLink(): Promise<CreatedDeviceLink> {
  return hubFetch('/device-links', { method: 'POST' });
}

export function readDeviceLink(id: string): Promise<DeviceLinkStatus> {
  return hubFetch(`/device-links/${encodeURIComponent(id)}`);
}

export function sendDeviceLink(id: string, envelope: string): Promise<void> {
  return hubFetch(`/device-links/${encodeURIComponent(id)}`, {
    method: 'PUT',
    json: { envelope },
  });
}

export function createParcel(
  songs: HubSong[],
  meta?: { name: string; unavailable: number },
): Promise<CreatedParcel> {
  return hubFetch('/parcels', { method: 'POST', json: meta ? { songs, ...meta } : { songs } });
}

export function createSpotifyParcel(playlists: ParcelPlaylist[]): Promise<CreatedParcel> {
  const json: SpotifyParcelRequest = { kind: 'spotify', playlists };
  return hubFetch('/parcels', { method: 'POST', json });
}

export async function fetchSpotifyPlaylistViaHub(
  id: string,
): Promise<{ playlist: SourcePlaylist; maybeTruncated: boolean }> {
  const read = await hubFetch<{ playlist: unknown; maybeTruncated: boolean }>(
    `/spotify/playlist/${encodeURIComponent(id)}`,
  );
  const playlist = sanitizeSourcePlaylist(read.playlist);
  if (!playlist) throw new HubError('spotify_unavailable', 502);
  return { playlist, maybeTruncated: read.maybeTruncated === true };
}

export function resolveShortLinkViaHub(code: string): Promise<SpotifyShortLink> {
  return hubFetch(`/spotify/short/${encodeURIComponent(code)}`);
}

export function fetchPlaylistPage(
  id: string,
  continuation: string | null,
  lang: Language,
): Promise<PlaylistPage> {
  const query = new URLSearchParams({ lang });
  if (continuation) query.set('continuation', continuation);
  return hubFetch(`/playlists/${encodeURIComponent(id)}?${query}`);
}

export function getParcelStatus(code: string, senderKey: string): Promise<ParcelStatus> {
  return hubFetch(`/parcels/${encodeURIComponent(code)}`, {
    headers: { 'X-Delete-Key': senderKey },
  });
}

export async function claimParcel(code: string): Promise<ClaimedParcel> {
  const parcel = await hubFetch<ClaimedParcel>(
    `/parcels/${encodeURIComponent(code)}/claim?accept=spotify`,
    { method: 'POST' },
  );
  const claimed: ClaimedParcel = {
    ...parcel,
    name: sanitizeParcelName(parcel.name),
    songs: cleanSongs(parcel.songs),
  };
  if (parcel.spotify) {
    claimed.spotify = parcel.spotify
      .map(sanitizeParcelPlaylist)
      .filter((playlist): playlist is ParcelPlaylist => playlist !== null);
  }
  return claimed;
}

export function cancelParcel(code: string, senderKey: string): Promise<void> {
  return hubFetch(`/parcels/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers: { 'X-Delete-Key': senderKey },
  });
}

export async function searchViaHub(
  q: string,
  kind: 'songs' | 'videos',
  lang: Language,
  continuation?: string,
): Promise<SearchPage> {
  const query = new URLSearchParams({ q, kind, lang });
  if (continuation) query.set('continuation', continuation);
  const res = await hubFetch<{ results: SearchResult[]; continuation?: string | null }>(
    `/search?${query}`,
  );
  // A Hub that has not been updated yet sends no token.
  return { results: res.results, continuation: res.continuation ?? null };
}

/** WebSocket address of a Jam: https becomes wss, http becomes ws. */
export function jamSocketUrl(code: string): string {
  const url = new URL(`${hubBase()}/hub/v1/jams/${encodeURIComponent(code)}/ws`);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}
