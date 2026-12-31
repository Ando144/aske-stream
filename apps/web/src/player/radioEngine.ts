import { t } from '../i18n';
import { catalog } from '../stores/radio';
import { toast } from '../stores/ui';
import { audio, resetSource, rt } from './runtime';
import type { RadioItem } from './types';

export interface RadioDeps {
  set: (partial: {
    mode?: 'radio';
    station?: RadioItem;
    position?: number;
    duration?: number;
    buffering?: boolean;
    isPlaying?: boolean;
    rate?: number;
  }) => void;
  updateMediaSession: () => void;
  /** Plays the element; `reload` connects the station again and plays it. */
  play: (reload: () => Promise<void>) => void;
}

/** Next (dir 1) or previous (dir -1) station, wrapping around; null if there is nowhere to go. */
export function stationAt(
  list: RadioItem[],
  currentKey: string | undefined,
  dir: 1 | -1,
): RadioItem | null {
  if (list.length < 2) return null;
  const i = list.findIndex((x) => x.key === currentKey);
  return list[(i + dir + list.length) % list.length] ?? null;
}

/** Web apps served over HTTPS cannot play http:// streams; try the https variant first. */
function upgradedUrl(url: string, forced: boolean): string {
  rt.triedHttpsUpgrade = false;
  if (!forced && url.startsWith('http://') && location.protocol === 'https:') {
    rt.triedHttpsUpgrade = true;
    return `https://${url.slice('http://'.length)}`;
  }
  return url;
}

export const isHlsStation = (item: RadioItem, url: string): boolean =>
  item.hls || /\.m3u8(\?|$)/i.test(url);

let streamFailed: () => void = () => undefined;

/** hls.js reports its fatal errors itself: the <audio> element may stay silent about them. */
export function onStreamFailure(listener: () => void): void {
  streamFailed = listener;
}

async function attachStream(url: string, isHls: boolean, seq: number): Promise<void> {
  if (isHls && !audio.canPlayType('application/vnd.apple.mpegurl')) {
    const { default: HlsLib } = await import('hls.js/light');
    if (seq !== rt.loadSeq) return;
    if (HlsLib.isSupported()) {
      rt.hls = new HlsLib({ enableWorker: true, lowLatencyMode: false });
      rt.hls.on(HlsLib.Events.ERROR, (_event, data) => {
        if (!data.fatal || seq !== rt.loadSeq) return;
        console.warn('[aske-radio] hls stream failed', data);
        streamFailed();
      });
      rt.hls.loadSource(url);
      rt.hls.attachMedia(audio);
      return;
    }
  }
  audio.src = url;
}

/** Load number of the station whose stream is still being attached. */
let attaching = -1;
/** `userPauseSeq` of the last play asked: a later pause keeps the station silent. */
let wantedAt = 0;

export const radioConnecting = (): boolean => attaching === rt.loadSeq;

/** Address of the last station connected. */
let lastUrl = '';
export const radioUrl = (): string => lastUrl;

/** No pause has been asked since the station was last asked to play. */
export const radioWanted = (): boolean => rt.userPauseSeq === wantedAt;

/** Play tapped while connecting: it wins over an earlier pause. */
export function keepRadioWanted(): void {
  wantedAt = rt.userPauseSeq;
}

/** A failed or stopped station has to be loaded again: play() does nothing for it. */
export function radioNeedsStart(isPlaying: boolean): boolean {
  return !!audio.error || !isPlaying || audio.paused;
}

async function connect(url: string, item: RadioItem, seq: number): Promise<void> {
  attaching = seq;
  lastUrl = url;
  keepRadioWanted();
  try {
    await attachStream(url, isHlsStation(item, url), seq);
  } finally {
    if (attaching === seq) attaching = -1;
  }
}

/** The single retry of a station whose play() failed. */
async function reconnect(url: string, item: RadioItem): Promise<void> {
  const seq = ++rt.loadSeq;
  resetSource();
  await connect(url, item, seq);
  if (seq === rt.loadSeq && radioWanted()) await audio.play();
}

/** A new attempt after a cut: at `url` if given, else https:// first as when it was put on. */
export function reconnectRadio(item: RadioItem, url?: string): Promise<void> {
  if (url) rt.triedHttpsUpgrade = false;
  return reconnect(url ?? upgradedUrl(item.streamUrl, false), item);
}

export async function startRadio(
  item: RadioItem,
  deps: RadioDeps,
  forceUrl?: string,
): Promise<void> {
  if (!navigator.onLine) {
    toast(t('radio.offline'), 'error');
    return;
  }
  const seq = ++rt.loadSeq;
  resetSource();
  const url = upgradedUrl(forceUrl ?? item.streamUrl, !!forceUrl);
  deps.set({ mode: 'radio', station: item, position: 0, duration: 0, buffering: true, rate: 1 });
  audio.playbackRate = 1;
  await connect(url, item, seq);
  if (seq !== rt.loadSeq) return;
  deps.updateMediaSession();
  // Paused while the stream was being attached: leave it loaded but silent.
  if (rt.userPauseSeq !== wantedAt) deps.set({ isPlaying: false, buffering: false });
  else deps.play(() => reconnect(url, item));
  if (item.rbUuid && !forceUrl) void catalog.click(item.rbUuid);
}
