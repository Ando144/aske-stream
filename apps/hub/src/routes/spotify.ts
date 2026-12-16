import { Hono } from 'hono';
import type { Context } from 'hono';
import { isShortLinkCode, isSpotifyPlaylistId } from '@aske/shared/spotify/link';
import type { HubAppEnv } from '../env';
import { HubHttpError } from '../lib/http';
import { enforceRateLimit } from '../lib/rateLimit';
import { readSpotifyPlaylist, resolveShortLink } from '../lib/spotify';

export const spotifyRoutes = new Hono<HubAppEnv>();

// Both routes share one bucket: each request makes the Hub fetch a page from Spotify.
function limit(c: Context<HubAppEnv>): Promise<void> {
  return enforceRateLimit(c, c.env.DB, 'spotify', 30, 10 * 60 * 1000);
}

spotifyRoutes.get('/playlist/:id', async (c) => {
  const id = c.req.param('id');
  if (!isSpotifyPlaylistId(id)) {
    throw new HubHttpError(400, 'invalid_request', 'Invalid playlist id');
  }
  await limit(c);
  return c.json(await readSpotifyPlaylist(id));
});

spotifyRoutes.get('/short/:code', async (c) => {
  const code = c.req.param('code');
  if (!isShortLinkCode(code)) {
    throw new HubHttpError(400, 'invalid_request', 'Invalid short link code');
  }
  await limit(c);
  return c.json(await resolveShortLink(code));
});
