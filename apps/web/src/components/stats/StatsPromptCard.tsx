import { useState } from 'react';
import { useLocation } from 'wouter';
import { loadValue, savePref } from '../../lib/storage';
import { shouldPrompt, snoozeFor } from '../../stats/prompt';
import { useLibrary } from '../../stores/library';
import { useStats } from '../../stores/stats';
import { ConsentSheet } from './ConsentSheet';

const SNOOZE_KEY = 'stats-prompt-snooze-until';

/** Asks the pending statistics question as soon as there is music to have statistics about. */
export function StatsPromptCard() {
  const [path] = useLocation();
  const [now] = useState(() => Date.now());
  const [snoozeUntil, setSnoozeUntil] = useState(() => loadValue<number>(SNOOZE_KEY, 0));
  const consent = useStats((s) => s.consent);
  const detail = useStats((s) => s.detail);
  const hasSongs = useLibrary((s) => s.loaded && s.order.length > 0);
  if (!shouldPrompt({ consent, detail, snoozeUntil, now, hasSongs, path })) return null;

  const close = () => {
    const closedAt = Date.now();
    const state = useStats.getState();
    // The sheet also closes after an answer, which needs no snooze.
    const context = { ...state, snoozeUntil: 0, now: closedAt, hasSongs, path };
    if (!shouldPrompt(context)) return;
    const until = snoozeFor(closedAt);
    savePref(SNOOZE_KEY, until);
    setSnoozeUntil(until);
  };
  return <ConsentSheet onClose={close} />;
}
