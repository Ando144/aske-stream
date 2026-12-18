/**
 * Links to single tracks on SoundCloud and Bandcamp (downloaded on the phone with yt-dlp).
 * Pure functions, unit-tested. Only exact hosts are accepted, never "contains" checks.
 */

export type AudioSite = 'soundcloud' | 'bandcamp';

export type AudioLink =
  | { kind: 'track'; site: AudioSite; url: string }
  | { kind: 'unsupported'; site: AudioSite; what: 'playlist' | 'album' | 'profile' }
  | null;

export const AUDIO_LINK_MAX = 300;

/** First Worker version whose API accepts `soundcloud` / `bandcamp` as a track source. */
export const AUDIO_SITES_MIN_SERVER = '0.17.0';

const SOUNDCLOUD_HOSTS = new Set(['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com']);
const SOUNDCLOUD_RESERVED = new Set(['likes', 'tracks', 'albums', 'reposts', 'popular-tracks']);
const BANDCAMP_HOST = /^[a-z0-9-]+\.bandcamp\.com$/;

function parseUrl(input: string): URL | null {
  const text = input.trim();
  if (!text || text.length > AUDIO_LINK_MAX) return null;
  try {
    const url = new URL(text);
    const plain = url.protocol === 'https:' || url.protocol === 'http:';
    return plain && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function segments(url: URL): string[] {
  return url.pathname.split('/').filter(Boolean);
}

function soundcloud(url: URL): AudioLink {
  const parts = segments(url);
  if (url.hostname === 'on.soundcloud.com') {
    if (parts.length !== 1) return null;
    return { kind: 'track', site: 'soundcloud', url: `https://on.soundcloud.com/${parts[0]}` };
  }
  if (!SOUNDCLOUD_HOSTS.has(url.hostname)) return null;
  if (parts.length === 3 && parts[1] === 'sets') {
    return { kind: 'unsupported', site: 'soundcloud', what: 'playlist' };
  }
  if (parts.length === 2 && !SOUNDCLOUD_RESERVED.has(parts[1]!)) {
    return {
      kind: 'track',
      site: 'soundcloud',
      url: `https://soundcloud.com/${parts[0]}/${parts[1]}`,
    };
  }
  if (parts.length <= 2) return { kind: 'unsupported', site: 'soundcloud', what: 'profile' };
  return null;
}

function bandcamp(url: URL): AudioLink {
  if (!BANDCAMP_HOST.test(url.hostname)) return null;
  const parts = segments(url);
  if (parts[0] === 'track' && parts.length === 2) {
    return { kind: 'track', site: 'bandcamp', url: `https://${url.hostname}/track/${parts[1]}` };
  }
  if (parts[0] === 'album') return { kind: 'unsupported', site: 'bandcamp', what: 'album' };
  if (parts.length <= 1) return { kind: 'unsupported', site: 'bandcamp', what: 'profile' };
  return null;
}

/** Recognises a SoundCloud or Bandcamp link; `null` when it is neither. */
export function parseAudioLink(input: string): AudioLink {
  const url = parseUrl(input);
  if (!url) return null;
  return soundcloud(url) ?? bandcamp(url);
}

/** True for any link on those sites, including the ones we cannot download yet. */
export function isAudioSiteUrl(input: string): boolean {
  return parseAudioLink(input) !== null;
}
