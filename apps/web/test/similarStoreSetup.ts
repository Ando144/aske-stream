import { afterEach, beforeEach, vi } from 'vitest';
import { setProtectedSuggestions } from '../src/similar/protect';
import type { EphemeralTrack } from '../src/similar/types';
import { usePlayer } from '../src/stores/player';
import { usePrefs } from '../src/stores/prefs';
import { useSimilar } from '../src/stores/similar';
import {
  applySuggestionResult,
  cancel,
  deleteSuggestionFiles,
  downloadSuggestion,
  enqueue,
  filterYoutube,
  h,
  loadAffinity,
  pickFromLibrary,
  recordKeep,
  retry,
  toast,
  youtubeCandidates,
} from './similarStoreMocks';

export const NOW = Date.UTC(2026, 0, 1, 12);
export const MIN = 60_000;

export function sug(id: string, over: Partial<EphemeralTrack['suggestion']> = {}, locations = {}) {
  return {
    id: `sg-${id}`,
    title: id,
    artist: 'x',
    locations,
    suggestion: {
      videoId: id,
      thumbnail: '',
      addedAt: NOW,
      playedAt: null,
      keptAt: null,
      ...over,
    },
  } as unknown as EphemeralTrack;
}
export const video = (id: string) => ({
  id,
  title: id,
  author: `au-${id}`,
  duration: 60,
  thumbnail: 't',
});
export const own = (n: number) => Array.from({ length: n }, (_, i) => `o${i}`);

export function play(ctx: string[], index = 0, extra: Record<string, unknown> = {}) {
  usePlayer.setState({
    context: ctx,
    index,
    currentId: ctx[index] ?? null,
    original: [],
    queue: [],
    suggested: [],
    ...extra,
  });
}

/** Clean fakes and stores for every test; call once per test file. */
export function setupSimilarStore() {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(NOW);
    h.online = true;
    h.kv.clear();
    h.jobs = [];
    h.pending = { queued: [], current: null, results: [] };
    for (const f of [
      toast,
      enqueue,
      downloadSuggestion,
      applySuggestionResult,
      deleteSuggestionFiles,
      youtubeCandidates,
      pickFromLibrary,
      filterYoutube,
      loadAffinity,
      recordKeep,
      cancel,
      retry,
    ])
      f.mockClear();
    loadAffinity.mockResolvedValue(null);
    cancel.mockResolvedValue({ canceled: true });
    setProtectedSuggestions(() => new Set());
    pickFromLibrary.mockReturnValue([]);
    filterYoutube.mockReturnValue([]);
    youtubeCandidates.mockResolvedValue([]);
    h.library.tracks = Object.fromEntries(
      own(20).map((id) => [id, { id, title: id, artist: 'a' }]),
    );
    h.library.order = own(20);
    useSimilar.setState({ tracks: {}, busy: false });
    usePrefs.setState({ similarIncludeOwn: true });
    play(own(10));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    for (const off of h.unsubscribers.splice(0)) off();
    vi.useRealTimers();
  });
}
