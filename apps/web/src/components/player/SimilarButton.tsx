import { Loader2, Sparkles } from 'lucide-react';
import { useT } from '../../i18n';
import { isNative } from '../../native/platform';
import { usePlayer } from '../../stores/player';
import { useSimilar } from '../../stores/similar';

/** "Add similar songs": mixes suggestions into the queue. Only in the Android app. */
export function SimilarButton() {
  const t = useT();
  const busy = useSimilar((s) => s.busy);
  const playing = usePlayer((s) => s.currentId !== null);
  const hasSuggested = usePlayer((s) => s.suggested.length > 0);
  if (!isNative || !playing) return null;
  const label = busy
    ? t('similar.working')
    : hasSuggested
      ? t('similar.buttonAgain')
      : t('similar.button');
  return (
    <button
      className="btn small"
      disabled={busy}
      onClick={() => void useSimilar.getState().shuffleIn()}
    >
      {busy ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />} {label}
    </button>
  );
}
