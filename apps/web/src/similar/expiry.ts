export const SUGGESTION_TTL_MS = 15 * 60 * 1000;

/** Ids of temporary suggestions whose files can be deleted. */
export function expiredSuggestions(
  records: readonly { id: string; addedAt: number; playedAt: number | null }[],
  now: number,
  inUse: ReadonlySet<string>,
  currentId: string | null,
  protectedIds?: ReadonlySet<string>,
): string[] {
  return records
    .filter((r) => {
      if (r.id === currentId || protectedIds?.has(r.id)) return false;
      if (r.playedAt !== null) return now - r.playedAt >= SUGGESTION_TTL_MS;
      return !inUse.has(r.id);
    })
    .map((r) => r.id);
}
