/** Pure helpers for the list of apps that may be opened while studying. */
import type { InstalledApp } from '../native/studyGuard';
import type { AllowedApp } from './lock';

const SUMMARY_NAMES = 2;

/** Lower case without accents, so "camara" finds "Cámara". */
function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

export function filterApps(apps: InstalledApp[], query: string): InstalledApp[] {
  const wanted = plain(query);
  return wanted ? apps.filter((app) => plain(app.label).includes(wanted)) : apps;
}

/** Chosen apps first, then the rest; each group by name. */
export function sortApps(apps: InstalledApp[], chosenIds: string[]): InstalledApp[] {
  const chosen = new Set(chosenIds);
  return [...apps].sort(
    (a, b) => Number(chosen.has(b.id)) - Number(chosen.has(a.id)) || a.label.localeCompare(b.label),
  );
}

export function toggleApp(allowed: AllowedApp[], { id, label }: AllowedApp): AllowedApp[] {
  if (allowed.some((app) => app.id === id)) return allowed.filter((app) => app.id !== id);
  return [...allowed, { id, label }];
}

/**
 * The saved apps that are still installed, with their current names. The same list when nothing
 * changes. An empty installed list is not believed: it would wipe the choice.
 */
export function pruneAllowed(allowed: AllowedApp[], installed: InstalledApp[]): AllowedApp[] {
  if (installed.length === 0) return allowed;
  const names = new Map(installed.map((app) => [app.id, app.label]));
  const kept = allowed.flatMap(({ id }) => {
    const label = names.get(id);
    return label ? [{ id, label }] : [];
  });
  const same =
    kept.length === allowed.length && kept.every((app, i) => app.label === allowed[i]!.label);
  return same ? allowed : kept;
}

/** Up to two names, then how many more. */
export function appsSummary(allowed: AllowedApp[]): string {
  const names = allowed
    .slice(0, SUMMARY_NAMES)
    .map((app) => app.label)
    .join(', ');
  const more = allowed.length - SUMMARY_NAMES;
  return more > 0 ? `${names} +${more}` : names;
}
