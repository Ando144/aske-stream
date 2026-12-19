import { findAll, get, MUSIC_CLIENT, parseDuration, text, type InnerTubeRequest } from './youtube';

export interface RelatedVideo {
  id: string;
  title: string;
  author: string;
  duration?: number;
  thumbnail: string;
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const HOST = 'https://music.youtube.com';

/** "Up next" request of YouTube Music: the radio of a video. */
export function buildRelatedRequest(videoId: string, lang = 'es'): InnerTubeRequest {
  return {
    url: `${HOST}/youtubei/v1/next?prettyPrint=false`,
    headers: {
      'Content-Type': 'application/json',
      Origin: HOST,
      'X-Youtube-Client-Name': '67',
      'X-Youtube-Client-Version': MUSIC_CLIENT.clientVersion,
    },
    body: JSON.stringify({
      context: { client: { ...MUSIC_CLIENT, hl: lang, gl: 'ES' } },
      videoId,
      playlistId: `RDAMVM${videoId}`,
      isAudioOnly: true,
    }),
  };
}

function lastThumb(node: unknown, id: string): string {
  const list = get(node, 'thumbnail', 'thumbnails');
  const url = Array.isArray(list) ? get(list[list.length - 1], 'url') : undefined;
  if (typeof url === 'string' && url) return url.startsWith('//') ? `https:${url}` : url;
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

function toVideo(r: Record<string, unknown>): RelatedVideo | null {
  const id = r.videoId;
  if (typeof id !== 'string' || !VIDEO_ID.test(id)) return null;
  const byline = (r.shortBylineText ?? r.longBylineText) as unknown;
  const author = text(get(byline, 'runs', 0)) || text(byline);
  const duration = parseDuration(text(r.lengthText));
  return {
    id,
    title: text(r.title),
    author,
    ...(duration !== undefined ? { duration } : {}),
    thumbnail: lastThumb(r, id),
  };
}

/** Related videos without the seed, deduplicated. [] if nothing is understood. */
export function parseRelatedResponse(json: unknown, seedId?: string): RelatedVideo[] {
  try {
    let found = findAll(json, 'playlistPanelVideoRenderer');
    if (found.length === 0) found = findAll(json, 'compactVideoRenderer');
    const seen = new Set<string>(seedId ? [seedId] : []);
    const out: RelatedVideo[] = [];
    for (const r of found) {
      const v = toVideo(r);
      if (!v || seen.has(v.id)) continue;
      seen.add(v.id);
      out.push(v);
    }
    return out;
  } catch {
    return [];
  }
}
