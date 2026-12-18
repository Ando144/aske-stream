import { parseAudioLink, type AudioSite } from '@aske/shared/audioLinks';
import { parseSpotifyLink } from '@aske/shared/spotify/link';
import { classifyPlaylistLink, isYoutubeUrl, youtubeVideoId } from '@aske/shared/youtube';

/** What another app shared with us ("Share → Aske Stream"). */
export type SharedLink =
  | { kind: 'video'; videoId: string; url: string }
  | { kind: 'playlist'; playlistId: string; url: string }
  | { kind: 'spotify'; text: string }
  | { kind: 'audio'; site: AudioSite; url: string }
  | { kind: 'blocked'; reason: 'mix' | 'personal' | 'spotifyOther' | 'audioList' }
  | { kind: 'invalid' };

const MAX_TEXT_LENGTH = 2000;
const URL_IN_TEXT = /https?:\/\/[^\s<>"]+/gi;
/** Punctuation of the surrounding sentence that sticks to the end of a link. */
const TRAILING_PUNCTUATION = /[.,;:!?'")\]}»”’]+$/;
const VIDEO_ID = /^[\w-]{6,20}$/;

/** The text comes from any app on the phone, so nothing in it is trusted. */
export function parseSharedText(text: string): SharedLink {
  const read = text.slice(0, MAX_TEXT_LENGTH);
  const spotify = parseSpotifyLink(read);
  if (spotify?.kind === 'unsupported') return { kind: 'blocked', reason: 'spotifyOther' };
  if (spotify) return { kind: 'spotify', text: read };

  const found = read.match(URL_IN_TEXT) ?? [];
  const urls = found.map((u) => u.replace(TRAILING_PUNCTUATION, ''));
  const youtube = urls.find(isYoutubeUrl);
  return youtube ? readYoutubeLink(youtube) : readAudioLink(urls);
}

function readAudioLink(urls: string[]): SharedLink {
  for (const url of urls) {
    const link = parseAudioLink(url);
    if (link?.kind === 'track') return { kind: 'audio', site: link.site, url: link.url };
    if (link) return { kind: 'blocked', reason: 'audioList' };
  }
  return { kind: 'invalid' };
}

function readYoutubeLink(url: string): SharedLink {
  const videoId = youtubeVideoId(url);
  if (videoId && VIDEO_ID.test(videoId)) return { kind: 'video', videoId, url };

  const list = classifyPlaylistLink(url);
  if (list.kind === 'playlist') return { kind: 'playlist', playlistId: list.id, url };
  if (list.kind === 'none') return { kind: 'invalid' };
  return { kind: 'blocked', reason: list.kind };
}
