import type { ExtraConsent, StatsConsent } from '../stores/stats';

const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
/** These screens open the same sheet themselves. */
const OWN_SHEET_PATHS = ['/recap', '/study', '/settings'];

export interface PromptContext {
  consent: StatsConsent;
  detail: ExtraConsent;
  snoozeUntil: number;
  now: number;
  hasSongs: boolean;
  path: string;
}

/** Settings has one path per category, and all of them count. */
function opensItsOwnSheet(path: string): boolean {
  return OWN_SHEET_PATHS.includes(path) || path.startsWith('/settings/');
}

export function shouldPrompt(ctx: PromptContext): boolean {
  const unanswered =
    ctx.consent === 'unset' ||
    ctx.consent === 'legacy' ||
    (ctx.consent === 'on' && ctx.detail === 'ask');
  return unanswered && ctx.now >= ctx.snoozeUntil && ctx.hasSongs && !opensItsOwnSheet(ctx.path);
}

export function snoozeFor(now: number): number {
  return now + SNOOZE_MS;
}
