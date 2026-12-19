export const MAX_SUGGESTIONS = 10;

export function suggestionCount(ownUpcoming: number): number {
  return Math.min(MAX_SUGGESTIONS, Math.max(3, Math.ceil(ownUpcoming / 2.5)));
}

export function stripSuggestions(
  upcoming: readonly string[],
  suggested: ReadonlySet<string>,
): string[] {
  return upcoming.filter((id) => !suggested.has(id));
}

/** Alternates library and YouTube picks; when one runs out the other fills in. */
export function mergePicks(
  library: readonly string[],
  youtube: readonly string[],
  total: number,
): string[] {
  const max = Math.min(total, MAX_SUGGESTIONS);
  const out = new Set<string>();
  let lib = 0;
  let yt = 0;
  let fromLibrary = true;
  while (out.size < max && (lib < library.length || yt < youtube.length)) {
    const useLibrary: boolean = lib < library.length && (fromLibrary || yt >= youtube.length);
    const id = useLibrary ? library[lib++] : youtube[yt++];
    if (id !== undefined) out.add(id);
    fromLibrary = !useLibrary;
  }
  return [...out];
}

/** One suggestion after every 2 or 3 own songs; leftovers go to the end. */
export function interleave(
  own: readonly string[],
  picks: readonly string[],
  rng: () => number,
): string[] {
  const pending = picks.slice(0, MAX_SUGGESTIONS);
  const out: string[] = [];
  const nextBlock = () => (rng() < 0.5 ? 2 : 3);
  let block = nextBlock();
  let run = 0;
  for (const id of own) {
    out.push(id);
    run++;
    if (run >= block && pending.length) {
      out.push(pending.shift() as string);
      run = 0;
      block = nextBlock();
    }
  }
  return [...out, ...pending];
}

/** Ids of `suggested` that are in `context` after `index`, in context order. */
export function pendingSuggestions(
  context: readonly string[],
  index: number,
  suggested: readonly string[],
): string[] {
  const set = new Set(suggested);
  return context.slice(index + 1).filter((id) => set.has(id));
}

/** `context[index]` if it is own; otherwise the nearest previous own id; null if none. */
export function ownAnchor(
  context: readonly string[],
  index: number,
  suggested: ReadonlySet<string>,
): string | null {
  for (let i = Math.min(index, context.length - 1); i >= 0; i--) {
    const id = context[i];
    if (id !== undefined && !suggested.has(id)) return id;
  }
  return null;
}

/** Re-interleaves the pending suggestions after the player reordered its own tracks. */
export function reapplySuggestions(
  context: readonly string[],
  index: number,
  pending: readonly string[],
  rng: () => number,
): { context: string[]; suggested: string[] } {
  const current = context[index];
  const currentIsSuggestion = current !== undefined && pending.includes(current);
  const toPlace = pending.filter((id) => id !== current);
  const skip = new Set(toPlace);
  const own = context.slice(index + 1).filter((id) => !skip.has(id) && id !== current);
  const tail = interleave(own, toPlace, rng);
  const placed = new Set(tail);
  const suggested = toPlace.filter((id) => placed.has(id));
  if (currentIsSuggestion) suggested.unshift(current);
  return { context: [...context.slice(0, index + 1), ...tail], suggested };
}

/** The first `ahead` ids that still need downloading. */
export function idsToPrefetch(
  nextIds: readonly string[],
  needsDownload: (id: string) => boolean,
  ahead = 3,
): string[] {
  return nextIds.slice(0, ahead).filter(needsDownload);
}

export const REFILL_AT = 2;

/** Suggestions still to play: in queue + context after index; the current one does not count. */
export function pendingCount(p: {
  queue: readonly string[];
  context: readonly string[];
  index: number;
  suggested: readonly string[];
}): number {
  const set = new Set(p.suggested);
  const upcoming = [...p.queue, ...p.context.slice(p.index + 1)];
  return upcoming.filter((id) => set.has(id)).length;
}

export function shouldRefill(pending: number, on: boolean, busy: boolean): boolean {
  return on && !busy && pending <= REFILL_AT;
}

export function refillSize(pending: number): number {
  return Math.max(0, MAX_SUGGESTIONS - pending);
}

/** New picks go among the own songs after the last pending suggestion; leftovers at the end. */
export function placeRefill(
  upcoming: readonly string[],
  suggested: ReadonlySet<string>,
  picks: readonly string[],
  rng: () => number,
): string[] {
  let lastPending = -1;
  upcoming.forEach((id, i) => {
    if (suggested.has(id)) lastPending = i;
  });
  const head = upcoming.slice(0, lastPending + 1);
  const tail = interleave(upcoming.slice(lastPending + 1), picks, rng);
  return [...head, ...tail];
}
