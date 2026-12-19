import { ownAnchor, pendingSuggestions, reapplySuggestions } from '../similar/mix';

export interface Arrangement {
  context: string[];
  index: number;
  suggested: string[];
}

interface Cursor {
  context: readonly string[];
  index: number;
  suggested: readonly string[];
}

/**
 * Reorders the user's own songs with `reorderOwn` (which knows nothing about suggestions) and
 * puts the pending suggestions back in between. A suggestion that is playing stays at the cursor.
 */
export function arrangeWithSuggestions(
  s: Cursor,
  reorderOwn: (anchor: string | null) => { context: string[]; index: number },
  rng: () => number = Math.random,
): Arrangement {
  if (!s.suggested.length) return { ...reorderOwn(s.context[s.index] ?? null), suggested: [] };
  const suggestedSet = new Set(s.suggested);
  const current = s.context[s.index];
  const onSuggestion = current !== undefined && suggestedSet.has(current);
  const pending = pendingSuggestions(s.context, s.index, s.suggested);
  const anchor = ownAnchor(s.context, s.index, suggestedSet);
  let { context, index } = reorderOwn(anchor);
  if (onSuggestion) {
    const at = anchor ? index + 1 : 0;
    context = [...context.slice(0, at), current, ...context.slice(at)];
    index = at;
    pending.unshift(current);
  }
  return { ...reapplySuggestions(context, index, pending, rng), index };
}
