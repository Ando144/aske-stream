import { Loader2, Sparkles } from 'lucide-react';
import { useT } from '../../i18n';
import { useTrackById } from '../../lib/trackLookup';
import { isNative } from '../../native/platform';
import { useCurrentTrackId, usePlayer } from '../../stores/player';
import { useSimilar } from '../../stores/similar';
import { useTaste } from '../../stores/taste';

/**
 * Turns similar songs on and off from the full screen player. Only in the Android app.
 * `onAsk` is called instead of turning them on while the taste question is unanswered.
 */
export function SparkButton({ onAsk }: { onAsk: () => void }) {
  const t = useT();
  const busy = useSimilar((s) => s.busy);
  const similarOn = usePlayer((s) => s.similarOn);
  const track = useTrackById(useCurrentTrackId());
  if (!isNative || track?.kind === 'podcast') return null;
  const on = similarOn || busy;
  const label = busy ? t('similar.working') : t('similar.button');

  function onClick(e: React.MouseEvent) {
    e.stopPropagation();
    if (!on && useTaste.getState().consent === 'unset') return onAsk();
    void useSimilar.getState().toggle();
  }

  // Never disabled: a tap while searching cancels the search.
  return (
    <button
      className={`icon-btn${on ? ' on' : ''}`}
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={on}
    >
      {busy ? <Loader2 size={24} className="spin" /> : <Sparkles size={24} />}
    </button>
  );
}
