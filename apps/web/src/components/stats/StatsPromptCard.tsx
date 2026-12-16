import { useState } from 'react';
import { useLocation } from 'wouter';
import { loadValue, savePref } from '../../lib/storage';
import { useLibrary } from '../../stores/library';
import { useStats } from '../../stores/stats';
import { ConsentSheet } from './ConsentSheet';

const SEEN_KEY = 'stats-prompt-seen';
/** These screens open the same sheet themselves. */
const OWN_SHEET_PATHS = ['/recap', '/study', '/settings'];

/** Asks the statistics question once, as soon as there is music to have statistics about. */
export function StatsPromptCard() {
  const [location] = useLocation();
  const [seen, setSeen] = useState(() => loadValue<boolean>(SEEN_KEY, false));
  const unanswered = useStats((s) => s.consent === 'unset' || s.consent === 'legacy');
  const hasSongs = useLibrary((s) => s.loaded && s.order.length > 0);
  if (seen || !unanswered || !hasSongs || OWN_SHEET_PATHS.includes(location)) return null;

  const close = () => {
    savePref(SEEN_KEY, true);
    setSeen(true);
  };
  return <ConsentSheet onClose={close} />;
}
