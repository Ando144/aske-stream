import { vi } from 'vitest';

/** State and fakes behind the `vi.mock` calls of the similar store tests. */
export const h = {
  online: true,
  kv: new Map<string, unknown>(),
  library: { tracks: {} as Record<string, unknown>, order: [] as string[], playlists: [] },
  pending: { queued: [] as string[], current: null as string | null, results: [] as unknown[] },
  finished: null as null | ((r: unknown) => void),
  jobs: [] as object[],
  unsubscribers: [] as (() => void)[],
};

export const toast = vi.fn();
export const enqueue = vi.fn(async () => undefined);
export const retry = vi.fn();
export const downloadSuggestion = vi.fn(async (_t: unknown, _priority: unknown) => undefined);
export const applySuggestionResult = vi.fn();
export const deleteSuggestionFiles = vi.fn(async (_id: string) => undefined);
export const youtubeCandidates = vi.fn();
export const pickFromLibrary = vi.fn();
export const filterYoutube = vi.fn();
export const loadAffinity = vi.fn();
export const recordKeep = vi.fn();
export const cancel = vi.fn();

export const platform = { isNative: true };
export const downloader = {
  Downloader: {
    pending: async () => h.pending,
    cancel,
    addListener: async (_e: string, cb: (r: unknown) => void) => {
      h.finished = cb;
      return { remove: () => undefined };
    },
  },
};
export const db = {
  kvGet: async (k: string) => h.kv.get(k),
  kvSet: async (k: string, v: unknown) => void h.kv.set(k, v),
};
export const statsRepo = { idbStatsRepo: { listBetween: async () => [] } };
export const library = { useLibrary: { getState: () => h.library } };
export const connectivity = { canUseNetwork: () => h.online };
export const downloads = { useDownloads: { getState: () => ({ enqueue, retry, jobs: h.jobs }) } };
export const ui = { toast };
export const taste = { loadAffinity, recordKeep };
export const download = { downloadSuggestion, applySuggestionResult, deleteSuggestionFiles };
export const youtube = { youtubeCandidates };
export const pick = { pickFromLibrary, filterYoutube };

export async function prefs() {
  const { create } = await import('zustand');
  return { usePrefs: create(() => ({ similarIncludeOwn: false })) };
}

export async function player() {
  const { create } = await import('zustand');
  const usePlayer = create<Record<string, unknown>>((set, get) => ({
    currentId: null,
    queue: [] as string[],
    context: [] as string[],
    original: [] as string[],
    index: 0,
    suggested: [] as string[],
    similarOn: false,
    setUpcoming: (upcoming: string[], suggested: string[]) => {
      const s = get() as { context: string[]; index: number };
      set({ context: [...s.context.slice(0, s.index + 1), ...upcoming], suggested });
    },
    stopSimilar: () => {
      const s = get() as { context: string[]; index: number; suggested: string[] };
      const marked = new Set(s.suggested);
      set({
        context: s.context.filter((id, i) => i <= s.index || !marked.has(id)),
        suggested: s.suggested.filter((id) => s.context.indexOf(id) <= s.index),
        similarOn: false,
      });
    },
  }));
  // Stores created by earlier tests must stop reacting to the shared player.
  const subscribe = usePlayer.subscribe;
  usePlayer.subscribe = (listener: Parameters<typeof subscribe>[0]) => {
    const off = subscribe(listener);
    h.unsubscribers.push(off);
    return off;
  };
  return { usePlayer };
}
