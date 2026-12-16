import { CapacitorHttp, type HttpResponse } from '@capacitor/core';
import {
  isSpotifyPlaylistId,
  isShortLinkCode,
  shortLinkUrl,
  spotifyEmbedUrl,
} from '@aske/shared/spotify/link';
import { useI18n } from '../i18n';
import { withTimeout } from '../lib/timeout';

const CONNECT_TIMEOUT_MS = 10_000;
const READ_TIMEOUT_MS = 15_000;
const SHORT_LINK_BODY_MAX = 512 * 1024;
// Spotify serves a stripped or blocking page to clients that do not look like a browser.
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

function getText(url: string): Promise<HttpResponse> {
  return withTimeout(
    CapacitorHttp.get({
      url,
      responseType: 'text',
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        'Accept-Language': useI18n.getState().language,
      },
      connectTimeout: CONNECT_TIMEOUT_MS,
      readTimeout: READ_TIMEOUT_MS,
    }),
    CONNECT_TIMEOUT_MS + READ_TIMEOUT_MS,
  );
}

function bodyOf(res: HttpResponse): string {
  return typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '');
}

export async function fetchSpotifyEmbedHtml(id: string): Promise<{ status: number; html: string }> {
  if (!isSpotifyPlaylistId(id)) throw new Error('Invalid Spotify playlist id');
  const res = await getText(spotifyEmbedUrl(id));
  return { status: res.status, html: bodyOf(res) };
}

export async function resolveSpotifyShortLink(code: string): Promise<string> {
  if (!isShortLinkCode(code)) throw new Error('Invalid Spotify short link code');
  const res = await getText(shortLinkUrl(code));
  return `${res.url}\n${bodyOf(res).slice(0, SHORT_LINK_BODY_MAX)}`;
}
