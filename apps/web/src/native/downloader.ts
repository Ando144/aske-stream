import { CapacitorHttp, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type {
  NativeJob,
  NativePending,
  NativeResult,
  NotificationTemplates,
} from '../downloads/types';
import {
  emptyRead,
  listingFromRead,
  readPages,
  type PageFetcher,
  type PlaylistListing,
  type PlaylistRead,
} from '../downloads/playlistReader';
import { cleanPastedLink } from '../lib/url';
import { withTimeout } from '../lib/timeout';
import {
  buildRelatedRequest,
  parseRelatedResponse,
  type RelatedVideo,
} from '@aske/shared/youtubeRelated';
import {
  buildBrowseRequest,
  buildSearchRequest,
  isPlaylistComplete,
  parsePlaylistPage,
  pickLongerList,
  parseSearchPage,
  youtubePlaylistId,
  type SearchKind,
  type SearchPage,
} from '@aske/shared/youtube';

/** apps/mobile/android/.../DownloaderPlugin.java (yt-dlp on the phone). */
export interface DownloaderPlugin {
  init(): Promise<{ version: string }>;
  updateEngine(options?: {
    channel?: 'stable' | 'nightly';
  }): Promise<{ updated: boolean; version: string }>;
  /** `url` may also be a SoundCloud/Bandcamp track: then title and uploader describe that track. */
  list(options: { url: string }): Promise<{
    title: string;
    uploader: string;
    entries: { id: string; title: string; uploader: string; duration: number }[];
  }>;
  /** Appends jobs to the phone's own queue (dedupe by jobId) and starts the service. */
  queue(options: { jobs: NativeJob[]; texts: NotificationTemplates }): Promise<void>;
  /** What the phone has queued, is downloading and finished (also while the app was closed). */
  pending(): Promise<NativePending>;
  /** Forgets a finished job's result and deletes its folder. */
  ack(options: { jobId: string }): Promise<void>;
  cancel(options: { jobId: string }): Promise<{ canceled: boolean }>;
  fetchImage(options: { url: string; jobId: string }): Promise<{ path: string }>;
  deleteFile(options: { path: string }): Promise<void>;
  setNotification(options: {
    active: boolean;
    title?: string;
    text?: string;
    /** Total progress of the batch, 0-100; -1 = indeterminate bar. */
    progress?: number;
    /** Only with active:false; if not empty the phone shows the final notice. */
    doneText?: string;
  }): Promise<void>;
  /** Removes the final "downloads finished" notice if present. */
  clearDoneNotice(): Promise<void>;
  requestNotifications(): Promise<{ granted: boolean }>;
  /** Temporary direct URL of a video's audio, to listen to it before downloading. */
  audioUrl(options: { videoId: string }): Promise<{ url: string }>;
  addListener(
    event: 'progress',
    listener: (p: { jobId: string; progress: number; eta: number }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    event: 'finished',
    listener: (r: NativeResult) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    event: 'network',
    listener: (p: { waiting: boolean }) => void,
  ): Promise<PluginListenerHandle>;
}

export const Downloader = registerPlugin<DownloaderPlugin>('Downloader');

/** Newest official yt-dlp release tag (e.g. "2025.11.20.232945"); null if it can't be read. */
export async function latestStableEngineVersion(): Promise<string | null> {
  try {
    const res = await CapacitorHttp.get({
      url: 'https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest',
      headers: { Accept: 'application/vnd.github+json' },
      responseType: 'json',
      connectTimeout: 10_000,
      readTimeout: 10_000,
    });
    const tag = (res.data as { tag_name?: unknown } | null)?.tag_name;
    return res.status === 200 && typeof tag === 'string' && tag ? tag : null;
  } catch {
    return null;
  }
}

/** One page of results from YouTube's own search API. */
async function searchViaInnerTube(
  query: string,
  kind: SearchKind,
  lang: string,
  continuation?: string,
): Promise<SearchPage> {
  const req = buildSearchRequest(query, kind, lang, continuation);
  const res = await CapacitorHttp.post({
    url: req.url,
    headers: req.headers,
    data: JSON.parse(req.body),
    responseType: 'json',
    connectTimeout: 10_000,
    readTimeout: 15_000,
  });
  if (res.status !== 200) throw new Error(`YouTube search answered ${res.status}`);
  return parseSearchPage(res.data);
}

/**
 * Search from the phone. Asks YouTube's own search API directly (fast, like
 * the YouTube app); if YouTube changes it and nothing comes back, falls back
 * to yt-dlp's search, which is slower but kept up to date by its maintainers.
 * Following pages have no fallback: yt-dlp would only repeat the first results.
 */
export async function searchOnPhone(
  query: string,
  kind: SearchKind,
  lang: string,
  continuation?: string,
): Promise<SearchPage> {
  if (continuation) return searchViaInnerTube(query, kind, lang, continuation);
  try {
    const page = await searchViaInnerTube(query, kind, lang);
    if (page.results.length) return page;
  } catch (err) {
    console.warn(err); // fall back below
  }
  if (kind === 'playlists') return { results: [], continuation: null };
  const list = await Downloader.list({ url: `ytsearch20:${query}` });
  const results = list.entries.map((e) => ({
    kind: 'video' as const,
    id: e.id,
    title: e.title,
    author: e.uploader,
    duration: e.duration || undefined,
    thumbnail: `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`,
    url: `https://www.youtube.com/watch?v=${e.id}`,
  }));
  return { results, continuation: null };
}

/** Songs YouTube Music suggests after `videoId`. Throws on network errors or HTTP other than 200. */
export async function relatedOnPhone(videoId: string, lang: string): Promise<RelatedVideo[]> {
  const req = buildRelatedRequest(videoId, lang);
  const res = await CapacitorHttp.post({
    url: req.url,
    headers: req.headers,
    data: JSON.parse(req.body),
    responseType: 'json',
    connectTimeout: 10_000,
    readTimeout: 15_000,
  });
  if (res.status !== 200) throw new Error(`YouTube related answered ${res.status}`);
  return parseRelatedResponse(res.data, videoId);
}

/** Title and uploader of a SoundCloud/Bandcamp track; null if the phone cannot read them. */
export async function readAudioLinkInfo(
  rawUrl: string,
): Promise<{ title: string; author: string } | null> {
  const url = cleanPastedLink(rawUrl);
  try {
    const info = await withTimeout(Downloader.list({ url }), YTDLP_LIST_TIMEOUT_MS);
    return info.title ? { title: info.title, author: info.uploader } : null;
  } catch (err) {
    console.warn('Could not read the link', err);
    return null;
  }
}

export type { PlaylistListing } from '../downloads/playlistReader';

/** At most 2 000 songs (20 pages) are read from one playlist. */
const MAX_PAGES = 20;
const INNERTUBE_TIMEOUT_MS = 30_000;
const YTDLP_LIST_TIMEOUT_MS = 120_000;

async function readViaInnerTube(id: string, lang: string): Promise<PlaylistRead> {
  const fetchPage: PageFetcher = async (continuation) => {
    const req = buildBrowseRequest(id, continuation, lang);
    const res = await CapacitorHttp.post({
      url: req.url,
      headers: req.headers,
      data: JSON.parse(req.body),
      responseType: 'json',
      connectTimeout: 10_000,
      readTimeout: 20_000,
    });
    return res.status === 200 ? parsePlaylistPage(res.data) : null;
  };
  const read = emptyRead();
  try {
    await withTimeout(readPages(fetchPage, read, { maxPages: MAX_PAGES }), INNERTUBE_TIMEOUT_MS);
  } catch {
    // keep whatever was read; yt-dlp may complete it below
  }
  return read;
}

/**
 * Lists a playlist from the phone. Like search: YouTube's own API first (a second or two,
 * 100 songs per page), yt-dlp when that fails or stops short of the announced count.
 * `onPartial` is called with the songs already read while yt-dlp is still working.
 */
export async function listPlaylistOnPhone(
  rawUrl: string,
  lang = 'es',
  onPartial?: (partial: PlaylistListing) => void,
): Promise<PlaylistListing> {
  const url = cleanPastedLink(rawUrl);
  const id = youtubePlaylistId(url);
  const inner = id ? await readViaInnerTube(id, lang) : emptyRead();
  const innerEntries = inner.entries;
  const totalCount = inner.totalCount;
  const fromInner = listingFromRead(inner);
  if (innerEntries.length && fromInner.complete) return fromInner;

  if (innerEntries.length) onPartial?.(fromInner);
  try {
    const list = await withTimeout(Downloader.list({ url }), YTDLP_LIST_TIMEOUT_MS);
    const backup = list.entries.map((e) => ({
      id: e.id,
      title: e.title,
      author: e.uploader,
      duration: e.duration || 0,
    }));
    const entries = pickLongerList(innerEntries, backup);
    return {
      title: fromInner.title || list.title,
      author: fromInner.author || list.uploader,
      entries,
      totalCount,
      complete: isPlaylistComplete(entries.length, totalCount, false),
      unavailable: inner.skipped,
    };
  } catch (err) {
    // A partial list is still useful; the sheet tells the user it is incomplete.
    if (innerEntries.length) return fromInner;
    throw err;
  }
}
