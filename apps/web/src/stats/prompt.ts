import type { ExtraConsent, StatsConsent } from '../stores/stats';

const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
/** These screens open the same sheet themselves. */
const OWN_SHEET_PATHS = ['/recap', '/study', '/settings'];

export interface PromptContext {
  consent: StatsConsent;
  extra: ExtraConsent;
  snoozeUntil: number;
  now: number;
  hasSongs: boolean;
  path: string;
}

export function shouldPrompt(ctx: PromptContext): boolean {
  const unanswered =
    ctx.consent === 'unset' ||
    ctx.consent === 'legacy' ||
    // Same rule as needsExtraAnswer, inlined so this module does not load the store.
    (ctx.consent === 'on' && ctx.extra === 'ask');
  return (
    unanswered && ctx.now >= ctx.snoozeUntil && ctx.hasSongs && !OWN_SHEET_PATHS.includes(ctx.path)
  );
}

export function snoozeFor(now: number): number {
  return now + SNOOZE_MS;
}
