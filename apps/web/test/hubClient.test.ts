import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function loadClient(hubUrl: string) {
  vi.resetModules();
  // The config falls back to the deployed Hub when the env var is empty, so mock it directly.
  vi.doMock('../src/config', async (importActual) => ({
    ...(await importActual<typeof import('../src/config')>()),
    HUB_URL: hubUrl,
  }));
  return import('../src/hub/client');
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('hub client', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('returns the parsed body on success', async () => {
    const client = await loadClient('https://hub.example/');
    fetchMock.mockResolvedValue(json(201, { id: 'x', deleteKey: 'k', expiresAt: 1 }));
    const created = await client.createSharedList('Mix', [
      { videoId: 'dQw4w9WgXcQ', title: 'T', artist: 'A' },
    ]);
    expect(created.id).toBe('x');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://hub.example/hub/v1/lists');
    expect(init.method).toBe('POST');
  });

  it('turns an error body into a HubError with its code and status', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockResolvedValue(json(410, { error: 'expired', message: 'gone' }));
    await expect(client.getSharedList('23456789AB')).rejects.toMatchObject({
      name: 'HubError',
      code: 'expired',
      status: 410,
    });
  });

  it('reports network failures as code network and status 0', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockRejectedValue(new TypeError('offline'));
    await expect(client.getJam('ABCDEF')).rejects.toMatchObject({ code: 'network', status: 0 });
  });

  it('fails with unavailable, without calling fetch, when there is no hub', async () => {
    const client = await loadClient('');
    expect(client.hubAvailable()).toBe(false);
    await expect(client.getJam('ABCDEF')).rejects.toMatchObject({ code: 'unavailable' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the delete key and accepts 204', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await client.deleteSharedList('23456789AB', 'secret');
    const init = fetchMock.mock.calls[0]![1];
    expect(new Headers(init.headers).get('X-Delete-Key')).toBe('secret');
    expect(init.method).toBe('DELETE');
  });

  it('searches inside a jam', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockResolvedValue(json(200, { results: [{ id: 'a' }] }));
    const results = await client.searchInJam('ABCDEF', 'rock & roll', 'es');
    expect(results).toHaveLength(1);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      'https://hub.example/hub/v1/jams/ABCDEF/search?q=rock+%26+roll&lang=es',
    );
  });

  it('builds the playlist page URL, with and without continuation', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockImplementation(async () => json(200, { entries: [] }));
    await client.fetchPlaylistPage('PLabc', null, 'es');
    await client.fetchPlaylistPage('PLabc', 'tok+en', 'eu');
    expect(fetchMock.mock.calls[0]![0]).toBe('https://hub.example/hub/v1/playlists/PLabc?lang=es');
    expect(fetchMock.mock.calls[1]![0]).toBe(
      'https://hub.example/hub/v1/playlists/PLabc?lang=eu&continuation=tok%2Ben',
    );
  });

  it('sends the parcel name and unavailable count only when given', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockImplementation(async () => json(201, { code: 'X' }));
    const songs = [{ videoId: 'dQw4w9WgXcQ', title: 'T', artist: 'A' }];
    await client.createParcel(songs);
    await client.createParcel(songs, { name: 'Mix', unavailable: 2 });
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body)).toEqual({ songs });
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).toEqual({
      songs,
      name: 'Mix',
      unavailable: 2,
    });
  });

  it('sends a blob body with its content type', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockResolvedValue(json(200, { photoAt: 1 }));
    const body = new Blob(['jpeg'], { type: 'image/jpeg' });
    await client.hubFetch('/groups/g/photo', { method: 'PUT', body });
    const init = fetchMock.mock.calls[0]![1];
    expect(init.body).toBe(body);
    expect(new Headers(init.headers).get('Content-Type')).toBe('image/jpeg');
  });

  it('returns a blob, or null when there is none', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockResolvedValueOnce(new Response('jpeg', { status: 200 }));
    expect(await (await client.hubFetchBlob('/groups/g/photo'))!.text()).toBe('jpeg');
    fetchMock.mockResolvedValueOnce(json(404, { error: 'not_found' }));
    expect(await client.hubFetchBlob('/groups/g/photo')).toBeNull();
  });

  it('throws a HubError when a blob request fails', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockResolvedValue(json(500, { error: 'internal_error' }));
    await expect(client.hubFetchBlob('/groups/g/photo')).rejects.toMatchObject({
      name: 'HubError',
      code: 'internal_error',
      status: 500,
    });
  });

  it('reads a Spotify playlist and resolves a short link through the hub', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockResolvedValueOnce(
      json(200, {
        playlist: { name: 'Mix', tracks: [{ title: 'Song', artists: [], durationMs: 1 }] },
        maybeTruncated: true,
      }),
    );
    expect((await client.fetchSpotifyPlaylistViaHub('37i9dQZF1DXcBWIGoYBM5M')).maybeTruncated).toBe(
      true,
    );
    fetchMock.mockResolvedValueOnce(json(200, { id: '37i9dQZF1DXcBWIGoYBM5M' }));
    expect(await client.resolveShortLinkViaHub('AbCd1234')).toEqual({
      id: '37i9dQZF1DXcBWIGoYBM5M',
    });
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      'https://hub.example/hub/v1/spotify/playlist/37i9dQZF1DXcBWIGoYBM5M',
      'https://hub.example/hub/v1/spotify/short/AbCd1234',
    ]);
  });

  it('creates a Spotify parcel', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockResolvedValue(json(201, { code: 'X' }));
    const playlists = [{ name: 'Mix', tracks: [{ title: 'T', artists: ['A'], durationMs: 0 }] }];
    await client.createSpotifyParcel(playlists);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://hub.example/hub/v1/parcels');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ kind: 'spotify', playlists });
  });

  it('claims a parcel saying that it understands Spotify ones', async () => {
    const client = await loadClient('https://hub.example');
    fetchMock.mockResolvedValue(json(200, { songs: [] }));
    await client.claimParcel('AB/CD');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://hub.example/hub/v1/parcels/AB%2FCD/claim?accept=spotify');
    expect(init.method).toBe('POST');
  });

  it('trims names of 5000 characters coming from the Hub', async () => {
    const client = await loadClient('https://hub.example');
    const long = 'x'.repeat(5000);
    fetchMock.mockResolvedValueOnce(
      json(200, {
        playlist: { name: long, tracks: [{ title: long, artists: [long], durationMs: 1 }] },
        maybeTruncated: false,
      }),
    );
    const { playlist } = await client.fetchSpotifyPlaylistViaHub('37i9dQZF1DXcBWIGoYBM5M');
    expect(playlist.name.length).toBe(120);
    expect(playlist.tracks[0]!.title.length).toBe(300);
    expect(playlist.tracks[0]!.artists[0]!.length).toBe(120);

    fetchMock.mockResolvedValueOnce(
      json(200, {
        id: 'x',
        name: long,
        songs: [{ videoId: 'dQw4w9WgXcQ', title: long, artist: long }],
      }),
    );
    const list = await client.getSharedList('x');
    expect(list.name.length).toBe(120);
    expect(list.songs[0]!.title.length).toBe(300);
  });

  it('maps https to wss and http to ws for the socket', async () => {
    expect((await loadClient('https://hub.example/')).jamSocketUrl('ABCDEF')).toBe(
      'wss://hub.example/hub/v1/jams/ABCDEF/ws',
    );
    expect((await loadClient('http://localhost:8787')).jamSocketUrl('ABCDEF')).toBe(
      'ws://localhost:8787/hub/v1/jams/ABCDEF/ws',
    );
  });
});
