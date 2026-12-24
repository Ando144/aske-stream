import type { SearchKind, SearchPage, SearchResult } from '@aske/shared/youtube';
import type { DownloaderPlugin, PlaylistListing } from '../../src/native/downloader';
import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import type { NativeJob, NativeResult } from '../../src/downloads/types';

/**
 * Fake yt-dlp for browser tests: "downloads" serve a small real WebM Opus
 * file and a 16:9 picture from /test-media/, with progress events.
 * Video ids starting with "fail" fail like a removed video.
 */
type Listener = (p: { jobId: string; progress: number; eta: number }) => void;
const listeners = new Set<Listener>();
const finishedListeners = new Set<(r: NativeResult) => void>();
const networkListeners = new Set<(p: { waiting: boolean }) => void>();
const nativeQueue: FakeJob[] = [];
let nativeCurrent: FakeJob | null = null;
/** The job stopped to let an urgent one go first, like `DownloadService.preemptedId`. */
let preempted: string | null = null;
let currentPct = 0;
const nativeResults: NativeResult[] = [];
let pumping = false;
const canceled = new Set<string>();
let installedChannel: 'stable' | 'nightly' = 'stable';
const w = window as unknown as { __fakeNative: { calls: string[]; notification: unknown } };
w.__fakeNative = { calls: [], notification: null };
const log = (s: string) => w.__fakeNative.calls.push(s);

type FakeJob = NativeJob & { priority: number };

/* The order of the phone's queue: the same rules as DownloadOrder.java. */
const NORMAL = 0;
const SOON = 2;
const NOW = 3;
const PREEMPT_BELOW_PCT = 70;

function demoteNow(): void {
  for (const job of nativeQueue) if (job.priority === NOW) job.priority = SOON;
}

/** Last of its level. There is only one NOW: the newest; the others become SOON. */
function insert(job: FakeJob): void {
  if (job.priority === NOW) demoteNow();
  const at = nativeQueue.findIndex((q) => q.priority < job.priority);
  nativeQueue.splice(at < 0 ? nativeQueue.length : at, 0, job);
}

/** An interrupted job goes back first of its level. */
function putBack(job: FakeJob): void {
  const at = nativeQueue.findIndex((q) => q.priority <= job.priority);
  nativeQueue.splice(at < 0 ? nativeQueue.length : at, 0, job);
}

/** Like `DownloadQueue.place`: a queued or running id only has its priority raised. */
function place(job: FakeJob): void {
  if (nativeResults.some((r) => r.jobId === job.jobId)) return;
  if (nativeCurrent?.jobId === job.jobId) {
    if (job.priority <= nativeCurrent.priority) return;
    nativeCurrent.priority = job.priority;
    if (job.priority === NOW) demoteNow();
    return;
  }
  if (job.priority === NOW && nativeCurrent?.priority === NOW) nativeCurrent.priority = SOON;
  const at = nativeQueue.findIndex((q) => q.jobId === job.jobId);
  if (at < 0) return insert(job);
  const queued = nativeQueue[at]!;
  if (job.priority <= queued.priority) return;
  nativeQueue.splice(at, 1);
  queued.priority = job.priority;
  insert(queued);
}

/** An urgent song is waiting: stop the running one unless it is urgent too or nearly done. */
function preemptIfUrgent(): void {
  if (!nativeCurrent || preempted === nativeCurrent.jobId) return;
  if (nativeQueue[0]?.priority !== NOW || nativeCurrent.priority === NOW) return;
  if (currentPct >= PREEMPT_BELOW_PCT) return;
  preempted = nativeCurrent.jobId;
  log(`preempt ${nativeCurrent.videoId}`);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const ALLOWED_AUDIO_URL =
  /^https:\/\/((www\.|m\.|on\.)?soundcloud\.com|[a-z0-9-]+\.bandcamp\.com)(\/|$)/i;

/** Like the phone: a link job downloads the link, never with YouTube clients. */
function fakeLinkInfo(url: string) {
  const site = url.includes('bandcamp') ? 'Bandcamp' : 'Soundcloud';
  return {
    id: url,
    title: 'Linked Song',
    uploader: 'Linked Artist',
    duration: 4,
    abr: 64,
    thumbnail: '/test-media/thumb.jpg',
    webpage_url: url,
    extractor_key: site,
  };
}

/** `aske:test-suggestion-delay-ms` is the whole time of a suggestion download (jobs `sg-…`). */
function suggestionStepMs(jobId: string): number {
  const total = Number(localStorage.getItem('aske:test-suggestion-delay-ms'));
  return jobId.startsWith('sg-') && total > 0 ? total / 4 : 80;
}

async function fakeDownload(jobId: string, videoId: string, url?: string) {
  log(`download ${url ?? videoId}`);
  // "resume" songs are slow so a test can reload the app while they are still downloading.
  const stepMs = videoId.startsWith('resume') ? 600 : suggestionStepMs(jobId);
  for (const progress of [10, 45, 80, 100]) {
    await sleep(stepMs);
    if (canceled.has(jobId) || preempted === jobId) {
      throw Object.assign(new Error('Canceled'), { code: 'canceled' });
    }
    currentPct = progress;
    listeners.forEach((l) => l({ jobId, progress, eta: 1 }));
  }
  const linkFails = url !== undefined && /fail/.test(url);
  if (linkFails) {
    throw Object.assign(new Error('ERROR: [soundcloud] Unable to download JSON metadata'), {
      code: 'download_failed',
    });
  }
  // "ytchg" never works; "ytfix" works only after the nightly engine is installed.
  if (
    videoId.startsWith('ytchg') ||
    (videoId.startsWith('ytfix') && installedChannel !== 'nightly')
  ) {
    throw Object.assign(
      new Error(`ERROR: [youtube] ${videoId}: Unable to extract nsig function code`),
      { code: 'download_failed' },
    );
  }
  // "allfail" tries every client like the phone does and gives up.
  if (videoId.startsWith('allfail')) {
    throw Object.assign(new Error('ERROR: [youtube] Unable to extract player response'), {
      code: 'all_clients_failed',
      clientsTried: 5,
    });
  }
  const suggestionFails =
    jobId.startsWith('sg-') && localStorage.getItem('aske:test-suggestion-fail') === '1';
  if (videoId.startsWith('fail') || suggestionFails) {
    throw Object.assign(new Error('ERROR: [youtube] fail: Video unavailable'), {
      code: 'download_failed',
    });
  }
  return {
    path: '/test-media/song.webm',
    bytes: 38931,
    ext: 'webm',
    info: url
      ? fakeLinkInfo(url)
      : {
          id: videoId,
          title: `Band - Song ${videoId} (Official Video)`,
          uploader: 'BandVEVO',
          duration: 4,
          abr: 64,
        },
  };
}

async function runNativeJob(jobId: string, videoId: string, url?: string): Promise<NativeResult> {
  try {
    const done = await fakeDownload(jobId, videoId, url);
    return { jobId, ok: true, ...done, elapsedMs: 320 };
  } catch (e) {
    const err = e as { code?: string; message?: string; clientsTried?: number };
    const code =
      err.code === 'canceled' || err.code === 'all_clients_failed' ? err.code : 'download_failed';
    return { jobId, ok: false, error: err.message, code, clientsTried: err.clientsTried };
  }
}

/** Simulates the phone's queue: one job at a time, by priority, each after a short delay. */
async function pump(): Promise<void> {
  if (pumping) return;
  pumping = true;
  for (let next = nativeQueue.shift(); next; next = nativeQueue.shift()) {
    nativeCurrent = next;
    currentPct = 0;
    const result = await runNativeJob(next.jobId, next.videoId, next.url);
    nativeCurrent = null;
    const interrupted = preempted === next.jobId;
    preempted = null;
    // Interrupted on purpose (not canceled by the user): back in the queue, nothing to report.
    if (interrupted && result.code === 'canceled' && !canceled.has(next.jobId)) {
      putBack(next);
      continue;
    }
    nativeResults.push(result);
    finishedListeners.forEach((l) => l(result));
  }
  pumping = false;
}

let silentUrl: string | null = null;

/** One second of silence. A blob: URL, because the app's CSP does not allow data: media. */
function silentWavUrl(): string {
  if (silentUrl) return silentUrl;
  const rate = 8000;
  const view = new DataView(new ArrayBuffer(44 + rate));
  const text = (at: number, s: string) =>
    [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + rate, true);
  text(8, 'WAVEfmt ');
  [16, 0x10001, rate, rate, 0x80001].forEach((v, i) => view.setUint32(16 + i * 4, v, true));
  text(36, 'data');
  view.setUint32(40, rate, true);
  new Uint8Array(view.buffer, 44).fill(128); // 8-bit PCM is unsigned: 128 is silence
  silentUrl = URL.createObjectURL(new Blob([view.buffer], { type: 'audio/wav' }));
  return silentUrl;
}

export const Downloader: DownloaderPlugin = {
  queue: async ({ jobs }) => {
    const bad = jobs.find((j) => j.url !== undefined && !ALLOWED_AUDIO_URL.test(j.url));
    if (bad) throw new Error('jobId and a valid videoId or an allowed url are required');
    log(`queue ${jobs.map((j) => j.url ?? j.videoId).join(',')}`);
    for (const job of jobs) {
      const priority = job.priority ?? NORMAL;
      if (priority !== NORMAL) log(`priority ${job.videoId} ${priority}`);
      // Asked again after a cancel: a new job, unless the canceled one is still stopping.
      if (nativeCurrent?.jobId !== job.jobId) canceled.delete(job.jobId);
      place({ ...job, priority });
    }
    if (jobs.some((j) => j.priority === NOW)) preemptIfUrgent();
    void pump();
  },
  pending: async () => ({
    queued: nativeQueue.map((j) => j.jobId),
    current: nativeCurrent?.jobId ?? null,
    results: [...nativeResults],
    waitingNetwork: false,
  }),
  ack: async ({ jobId }) => {
    const i = nativeResults.findIndex((r) => r.jobId === jobId);
    if (i >= 0) nativeResults.splice(i, 1);
  },
  init: async () => (log('init'), { version: '2025.11.12' }),
  updateEngine: async (options) => {
    installedChannel = options?.channel === 'nightly' ? 'nightly' : 'stable';
    log(`update ${installedChannel}`);
    return {
      updated: true,
      version: installedChannel === 'nightly' ? '2026.12.10.120000' : '2026.11.01',
    };
  },
  list: async ({ url }) => {
    log(`list ${url}`);
    // "PLbig" is a long playlist (like the 168-song one that showed an empty panel).
    const count = url.includes('PLbig') ? 150 : 3;
    return {
      title: url.includes('PLbig') ? 'Big playlist' : 'Test playlist',
      uploader: 'Tester',
      entries: Array.from({ length: count }, (_, i) => i + 1).map((n) => ({
        // Different playlists (by their last letters) give different songs.
        id: url.includes('RESUME')
          ? `resume00000${n}`
          : `${url.includes('PLbig') ? 'big' : 'plvid'}${String(n).padStart(8, '0')}`,
        title: `Band - Track ${n} (Official Video)`,
        uploader: 'BandVEVO',
        duration: 4,
      })),
    };
  },
  cancel: async ({ jobId }) => {
    canceled.add(jobId);
    const i = nativeQueue.findIndex((j) => j.jobId === jobId);
    if (i >= 0) nativeQueue.splice(i, 1);
    return { canceled: true };
  },
  fetchImage: async () => ({ path: '/test-media/thumb.jpg' }),
  deleteFile: async ({ path }) => void log(`delete ${path}`),
  setNotification: async (n) => {
    w.__fakeNative.notification = n;
  },
  clearDoneNotice: async () => undefined,
  requestNotifications: async () => ({ granted: true }),
  audioUrl: async ({ videoId }) => {
    log(`audioUrl ${videoId}`);
    if (videoId.startsWith('fail')) {
      throw Object.assign(new Error('Video unavailable'), { code: 'audio_url_failed' });
    }
    return { url: silentWavUrl() };
  },
  addListener: (async (event: string, listener: unknown) => {
    const set = (
      event === 'finished' ? finishedListeners : event === 'network' ? networkListeners : listeners
    ) as Set<unknown>;
    set.add(listener);
    return { remove: async () => void set.delete(listener) };
  }) as DownloaderPlugin['addListener'],
};

export async function latestStableEngineVersion(): Promise<string | null> {
  return '2026.11.01';
}

function fakePlaylist(id: string, title: string, count: number): SearchResult {
  return {
    kind: 'playlist',
    id,
    title,
    author: 'Tester',
    count,
    thumbnail: '/test-media/thumb.jpg',
    url: `https://www.youtube.com/playlist?list=${id}`,
  };
}

function fakeSong(id: string, title: string, duration: number): SearchResult {
  return {
    kind: 'video',
    id,
    title,
    author: 'Band',
    duration,
    thumbnail: '/test-media/thumb.jpg',
    url: `https://www.youtube.com/watch?v=${id}`,
  };
}

/** Fixed answers for the songs of the fake Spotify playlist: sure, doubtful and not found. */
function spotifySongResults(query: string): SearchResult[] | null {
  if (query.includes('Sure Song')) return [fakeSong('sure0000001', 'Sure Song', 200)];
  if (query.includes('Doubt Song')) {
    return [
      fakeSong('doubt000001', 'Doubt Song (Live)', 215),
      fakeSong('doubt000002', 'Doubt Song cover', 190),
      fakeSong('doubt000003', 'Doubt Songs', 170),
    ];
  }
  if (query.includes('Nothing Song')) return [];
  return null;
}

function fakeVideo(id: string, n: number): SearchResult {
  return {
    kind: 'video',
    id,
    title: `Result ${n}`,
    author: 'Band',
    duration: 199 + n,
    thumbnail: '/test-media/thumb.jpg',
    url: `https://www.youtube.com/watch?v=${id}`,
  };
}

/** Two pages; the second repeats one result of the first, like YouTube does. */
export async function searchOnPhone(
  query: string,
  kind: SearchKind,
  _lang?: string,
  continuation?: string,
): Promise<SearchPage> {
  log(`search ${kind} ${query}${continuation ? ' more' : ''}`);
  const spotifyResults = kind === 'playlists' ? null : spotifySongResults(query);
  if (spotifyResults) return { results: spotifyResults, continuation: null };
  const first =
    kind === 'playlists'
      ? [
          fakePlaylist('PLtest0000001', 'Test playlist', 3),
          fakePlaylist('PLbig00000001', 'Big playlist', 150),
        ]
      : ['song0000001', 'song0000002', 'fail0000001'].map((id, i) => fakeVideo(id, i + 1));
  if (!continuation) return { results: first, continuation: 'fake-page-2' };
  const added =
    kind === 'playlists'
      ? fakePlaylist('PLmore0000001', 'More playlist', 3)
      : fakeVideo('song0000004', 4);
  return { results: [...first.slice(-1), added], continuation: null };
}

export async function listPlaylistOnPhone(
  url: string,
  _lang?: string,
  _onPartial?: (partial: PlaylistListing) => void,
): Promise<PlaylistListing> {
  const list = await Downloader.list({ url });
  return {
    title: list.title,
    author: list.uploader,
    entries: list.entries.map((e) => ({
      id: e.id,
      title: e.title,
      author: e.uploader,
      duration: e.duration,
    })),
    totalCount: list.entries.length,
    complete: true,
    unavailable: 0,
  };
}

export async function readAudioLinkInfo(
  url: string,
): Promise<{ title: string; author: string } | null> {
  log(`link-info ${url}`);
  const info = fakeLinkInfo(url);
  return { title: info.title, author: info.uploader };
}

let relatedCalls = 0;

/**
 * Eight videos whose ids change on every call (so a refill always finds new ones), plus two the library
 * already has: one by video id and one by title and artist.
 * `aske:test-related-fail` = "1" makes the call fail like a network error.
 */
export async function relatedOnPhone(videoId: string, _lang?: string): Promise<RelatedVideo[]> {
  log(`related ${videoId}`);
  if (localStorage.getItem('aske:test-related-fail') === '1') {
    throw new Error('YouTube related answered 500');
  }
  const seed = `${String(relatedCalls++).padStart(3, '0')}${videoId.slice(-3)}`;
  const fresh = Array.from({ length: 8 }, (_, i) => i + 1).map((n) => ({
    id: `rel${seed}${String(n).padStart(2, '0')}`,
    title: `Related ${seed} ${n}`,
    author: `Band ${n % 3}`,
    duration: 200,
    thumbnail: '/test-media/thumb.jpg',
  }));
  const owned = [
    { id: 'song0000002', title: 'Unrelated Copy', author: 'Other' },
    { id: 'duptitle001', title: 'Song song0000003', author: 'Band' },
  ].map((v) => ({ ...v, duration: 200, thumbnail: '/test-media/thumb.jpg' }));
  return [...fresh.slice(0, 4), ...owned, ...fresh.slice(4)];
}
