import { create } from 'zustand';
import { isCacheFresh, LYRICS_MATCHER_VERSION, readLyrics, writeLyrics } from '../lyrics/cache';
import type { LrcLine } from '../lyrics/lrc';
import { fetchLyrics, LyricsNetworkError, type LyricsResult } from '../lyrics/lrclib';
import { canUseNetwork } from './connectivity';
import { useLibrary } from './library';
import { usePrefs } from './prefs';

export type LyricsStatus =
  'idle' | 'loading' | 'synced' | 'plain' | 'instrumental' | 'none' | 'offline' | 'error';

interface LyricsView {
  status: LyricsStatus;
  lines: LrcLine[];
  plain: string | null;
}

interface LyricsState extends LyricsView {
  trackId: string | null;
  load(trackId: string): Promise<void>;
  /** Forgets the current song (e.g. when lyrics are turned off). */
  reset(): void;
}

const EMPTY: LyricsView = { status: 'idle', lines: [], plain: null };

function viewOf(result: LyricsResult | null): LyricsView {
  if (!result) return { ...EMPTY, status: 'none' };
  if (result.synced?.length) return { ...EMPTY, status: 'synced', lines: result.synced };
  if (result.plain) return { ...EMPTY, status: 'plain', plain: result.plain };
  if (result.instrumental) return { ...EMPTY, status: 'instrumental' };
  return { ...EMPTY, status: 'none' };
}

export const useLyrics = create<LyricsState>((set, get) => {
  /** True while `trackId` is still the song being loaded (otherwise the answer is stale). */
  const current = (trackId: string) => get().trackId === trackId;

  async function search(trackId: string) {
    const track = useLibrary.getState().tracks[trackId];
    if (!track) return set({ ...EMPTY });
    try {
      const result = await fetchLyrics({
        title: track.title,
        artist: track.artist,
        album: track.album,
        durationSec: track.durationMs / 1000,
      });
      if (!current(trackId)) return;
      await writeLyrics({
        trackId,
        fetchedAt: Date.now(),
        result,
        matcher: LYRICS_MATCHER_VERSION,
      });
      if (current(trackId)) set(viewOf(result));
    } catch (err) {
      if (!current(trackId)) return;
      if (err instanceof LyricsNetworkError) {
        console.warn('Could not fetch lyrics', err);
        return set({ ...EMPTY, status: 'error' });
      }
      // An aborted request is not a failure the user should see.
      if (err instanceof DOMException && err.name === 'AbortError') return set({ ...EMPTY });
      throw err;
    }
  }

  return {
    ...EMPTY,
    trackId: null,
    async load(trackId) {
      const state = get();
      if (state.trackId === trackId && state.status !== 'error' && state.status !== 'offline') {
        return;
      }
      const track = useLibrary.getState().tracks[trackId];
      if (!usePrefs.getState().lyricsEnabled || !track || track.kind === 'podcast') {
        return set({ ...EMPTY, trackId });
      }
      set({ ...EMPTY, trackId, status: 'loading' });
      const cached = await readLyrics(trackId);
      if (!current(trackId)) return;
      if (cached && isCacheFresh(cached, Date.now())) return set(viewOf(cached.result));
      if (!canUseNetwork()) return set({ ...EMPTY, status: 'offline' });
      await search(trackId);
    },
    reset() {
      set({ ...EMPTY, trackId: null });
    },
  };
});
