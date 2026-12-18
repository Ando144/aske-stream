import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HubHttpError } from '../src/lib/http';
import { spotifyRoutes } from '../src/routes/spotify';
import { FakeD1 } from './fakeDb';

const ID = '37i9dQZF1DXcBWIGoYBM5M';
const CODE = 'AbC123xyz';

function embedHtml(entity: unknown): string {
  const data = { props: { pageProps: { state: { data: { entity } } } } };
  return `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script>`;
}

function playlistHtml(count: number): string {
  const trackList = Array.from({ length: count }, (_, i) => ({
    uri: `spotify:track:${String(i).padStart(22, '0')}`,
    title: `Song ${i}`,
    subtitle: 'Band',
    duration: 200000,
  }));
  return embedHtml({ type: 'playlist', name: 'My list', trackList });
}

function mockFetch(reply: () => Response | Promise<Response>) {
  const spy = vi.fn(async (_url: string, _init?: RequestInit) => reply());
  vi.stubGlobal('fetch', spy);
  return spy;
}

function redirect(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location } });
}

function setup() {
  const app = new Hono();
  app.route('/hub/v1/spotify', spotifyRoutes);
  app.onError((err, c) =>
    err instanceof HubHttpError
      ? c.json({ error: err.code, message: err.message }, err.status)
      : c.json({ error: 'internal_error' }, 500),
  );
  const db = new FakeD1();
  const get = (path: string) => app.request(`/hub/v1/spotify${path}`, {}, { DB: db });
  return { get, db };
}

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(((await res.json()) as { error: string }).error).toBe(code);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('GET /playlist/:id', () => {
  it('returns the playlist read from the embed page', async () => {
    const spy = mockFetch(() => new Response(playlistHtml(2)));
    const res = await setup().get(`/playlist/${ID}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      playlist: {
        name: 'My list',
        sourceUrl: `https://open.spotify.com/playlist/${ID}`,
        tracks: [{ title: 'Song 0' }, { title: 'Song 1' }],
      },
      maybeTruncated: false,
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]![0]).toBe(`https://open.spotify.com/embed/playlist/${ID}`);
    expect(spy.mock.calls[0]![1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it('flags a playlist with 100 tracks as maybe truncated', async () => {
    mockFetch(() => new Response(playlistHtml(100)));
    const res = await setup().get(`/playlist/${ID}`);
    expect(await res.json()).toMatchObject({ maybeTruncated: true });
  });

  it('answers 404 for a private playlist', async () => {
    mockFetch(() => new Response(embedHtml(null)));
    await expectError(await setup().get(`/playlist/${ID}`), 404, 'spotify_not_found');
  });

  it('answers 404 when Spotify answers 404', async () => {
    mockFetch(() => new Response('nope', { status: 404 }));
    await expectError(await setup().get(`/playlist/${ID}`), 404, 'spotify_not_found');
  });

  it('answers 502 and logs when the page format changed', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch(() => new Response('<html>new design</html>'));
    await expectError(await setup().get(`/playlist/${ID}`), 502, 'spotify_unavailable');
    expect(log).toHaveBeenCalled();
  });

  it('answers 502 when Spotify answers with a server error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch(() => new Response('oops', { status: 500 }));
    await expectError(await setup().get(`/playlist/${ID}`), 502, 'spotify_unavailable');
  });

  it('answers 502 on timeout', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch(() => Promise.reject(new DOMException('timed out', 'TimeoutError')));
    await expectError(await setup().get(`/playlist/${ID}`), 502, 'spotify_unavailable');
  });

  it('answers 502 and stops reading when the body is over 2 MB', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let cancelled = false;
    const endless = new ReadableStream<Uint8Array>({
      pull: (controller) => controller.enqueue(new Uint8Array(256 * 1024)),
      cancel: () => {
        cancelled = true;
      },
    });
    mockFetch(() => new Response(endless));
    await expectError(await setup().get(`/playlist/${ID}`), 502, 'spotify_unavailable');
    expect(cancelled).toBe(true);
  });

  it('answers 400 for an invalid id without calling fetch or counting the request', async () => {
    const spy = mockFetch(() => new Response(''));
    const { get, db } = setup();
    await expectError(await get('/playlist/not-an-id'), 400, 'invalid_request');
    expect(spy).not.toHaveBeenCalled();
    expect(db.limits.size).toBe(0);
  });

  it('answers 429 after 30 requests, shared with short links', async () => {
    const spy = mockFetch(() => new Response(playlistHtml(1)));
    const { get } = setup();
    for (let i = 0; i < 30; i++) expect((await get(`/playlist/${ID}`)).status).toBe(200);
    await expectError(await get(`/playlist/${ID}`), 429, 'rate_limited');
    await expectError(await get(`/short/${CODE}`), 429, 'rate_limited');
    expect(spy).toHaveBeenCalledTimes(30);
  });
});

describe('GET /short/:code', () => {
  it('finds the id after following redirects', async () => {
    const replies = [
      redirect('https://spotify.app.link/x'),
      redirect(`https://open.spotify.com/playlist/${ID}?si=x`),
    ];
    const spy = mockFetch(() => replies.shift() ?? new Response('<html></html>'));
    const res = await setup().get(`/short/${CODE}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: ID });
    expect(spy.mock.calls[0]![0]).toBe(`https://spotify.link/${CODE}`);
    expect(spy.mock.calls[0]![1]).toMatchObject({ redirect: 'manual' });
  });

  it('finds the id in the body', async () => {
    mockFetch(() => new Response(`<a href="https://open.spotify.com/playlist/${ID}">open</a>`));
    expect(await (await setup().get(`/short/${CODE}`)).json()).toEqual({ id: ID });
  });

  it('answers 404 when a redirect leaves Spotify', async () => {
    const spy = mockFetch(() => redirect('https://evil.example/playlist'));
    await expectError(await setup().get(`/short/${CODE}`), 404, 'spotify_not_found');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('answers 404 for a non-https redirect', async () => {
    mockFetch(() => redirect('http://open.spotify.com/playlist/x'));
    await expectError(await setup().get(`/short/${CODE}`), 404, 'spotify_not_found');
  });

  it('answers 404 after more than 5 redirects', async () => {
    const spy = mockFetch(() => redirect('https://spotify.link/again'));
    await expectError(await setup().get(`/short/${CODE}`), 404, 'spotify_not_found');
    expect(spy).toHaveBeenCalledTimes(6);
  });

  it('answers 404 when the link does not lead to a playlist', async () => {
    mockFetch(() => new Response('<html></html>'));
    await expectError(await setup().get(`/short/${CODE}`), 404, 'spotify_not_found');
  });

  it('answers 404 when the short link does not exist', async () => {
    mockFetch(() => new Response('', { status: 404 }));
    await expectError(await setup().get(`/short/${CODE}`), 404, 'spotify_not_found');
  });

  it('answers 502 when the body is over 512 KB', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch(() => new Response('a'.repeat(512 * 1024 + 1)));
    await expectError(await setup().get(`/short/${CODE}`), 502, 'spotify_unavailable');
  });

  it('answers 400 for an invalid code without calling fetch', async () => {
    const spy = mockFetch(() => new Response(''));
    await expectError(await setup().get('/short/a.b'), 400, 'invalid_request');
    expect(spy).not.toHaveBeenCalled();
  });
});
