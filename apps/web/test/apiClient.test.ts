import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  api,
  apiFor,
  configureApi,
  onUnauthorized,
  playlistCoverUrl,
} from '../src/api/client';

const emptyLibrary = () =>
  new Response(JSON.stringify({ tracks: [] }), { status: 200, headers: { ETag: 'e' } });

function stubFetch(res: () => Response) {
  const fn = vi.fn(async () => res());
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  configureApi('', null);
});

describe('apiFor', () => {
  it('uses its own baseUrl and token regardless of the global target', async () => {
    configureApi('https://other', 'GLOBAL');
    const fetchMock = stubFetch(emptyLibrary);
    await apiFor({ baseUrl: 'https://x/', token: 'T' }).library();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://x/api/library');
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer T');
  });

  it('does not notify onUnauthorized on 401, while api does', async () => {
    const listener = vi.fn();
    const off = onUnauthorized(listener);
    stubFetch(() => new Response('{}', { status: 401 }));
    await expect(apiFor({ baseUrl: 'https://x', token: 'T' }).library()).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(listener).not.toHaveBeenCalled();
    await expect(api.library()).rejects.toBeInstanceOf(ApiError);
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });
});

describe('reorderFolders', () => {
  it('PUTs the ids to /api/folders/order', async () => {
    const fetchMock = stubFetch(
      () => new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
    await apiFor({ baseUrl: 'https://x', token: 'T' }).reorderFolders(['a', 'b']);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://x/api/folders/order');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({ ids: ['a', 'b'] });
  });
});

describe('pin and playlist order', () => {
  const jsonRes = () =>
    new Response('{"playlists":[]}', {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  const target = { baseUrl: 'https://x', token: 'T' };

  it('PUTs folderId and ids to /api/playlists/order', async () => {
    const fetchMock = stubFetch(jsonRes);
    await apiFor(target).orderPlaylists(null, ['a', 'b']);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://x/api/playlists/order');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({ folderId: null, ids: ['a', 'b'] });
  });

  it('PATCHes pinned on a playlist and on a folder', async () => {
    const fetchMock = stubFetch(jsonRes);
    await apiFor(target).updatePlaylist('p1', { pinned: true });
    await apiFor(target).updateFolder('f1', { pinned: false });
    const [plUrl, plInit] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const [foUrl, foInit] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(plUrl).toBe('https://x/api/playlists/p1');
    expect(JSON.parse(plInit.body as string)).toEqual({ pinned: true });
    expect(foUrl).toBe('https://x/api/folders/f1');
    expect(JSON.parse(foInit.body as string)).toEqual({ pinned: false });
  });
});

describe('ingestExists', () => {
  it('queries the exists endpoint', async () => {
    const fetchMock = stubFetch(() => new Response(JSON.stringify({ exists: true, id: 'a' })));
    const out = await apiFor({ baseUrl: 'https://x', token: null }).ingestExists('youtube', 'r f');
    expect(out).toEqual({ exists: true, id: 'a' });
    const [url] = fetchMock.mock.calls[0] as unknown as [string];
    expect(url).toBe('https://x/api/ingest/exists?source=youtube&ref=r+f');
  });
});

describe('playlist covers', () => {
  it('playlistCoverUrl adds the version and the token without breaking the URL', () => {
    configureApi('https://x/', 'T K');
    expect(playlistCoverUrl('p1', 123)).toBe('https://x/media/playlist-cover/p1?v=123&t=T%20K');
    configureApi('', null);
    expect(playlistCoverUrl('p1', 123)).toBe('/media/playlist-cover/p1?v=123');
  });

  it('setPlaylistCover sends multipart with the cover field', async () => {
    const fetchMock = stubFetch(() => new Response('{}'));
    const jpeg = new Blob(['x'], { type: 'image/jpeg' });
    await apiFor({ baseUrl: 'https://x', token: null }).setPlaylistCover('p1', jpeg);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://x/api/playlists/p1/cover');
    expect(init.method).toBe('PUT');
    expect((init.body as FormData).get('cover')).toBeInstanceOf(Blob);
  });
});

describe('fetchMedia', () => {
  it('returns a Blob', async () => {
    const fetchMock = stubFetch(() => new Response(new Blob(['abc'])));
    const blob = await apiFor({ baseUrl: 'https://x', token: 'T' }).fetchMedia('audio', 'id');
    expect(blob.size).toBe(3);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://x/media/audio/id');
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer T');
  });

  it('throws ApiError on 404', async () => {
    stubFetch(() => new Response('{"error":"not_found"}', { status: 404 }));
    await expect(
      apiFor({ baseUrl: 'https://x', token: null }).fetchMedia('cover', 'id'),
    ).rejects.toMatchObject({ status: 404, code: 'not_found' });
  });
});

describe('replaceAudio', () => {
  const put = () => api.replaceAudio('t1', new FormData());
  const notFound = (message: string) => () =>
    new Response(JSON.stringify({ error: 'not_found', message }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });

  it('turns the real 404 of an old Worker into server_outdated', async () => {
    stubFetch(notFound('Unknown endpoint'));
    await expect(put()).rejects.toMatchObject({ code: 'server_outdated' });
  });

  it('keeps the 404 of a missing track', async () => {
    stubFetch(notFound('Track not found'));
    await expect(put()).rejects.toMatchObject({ code: 'not_found' });
  });
});
