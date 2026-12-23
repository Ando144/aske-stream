import { Loader2, Sparkles } from 'lucide-react';
import { useT } from '../../i18n';
import { isNative } from '../../native/platform';
import { usePlayer } from '../../stores/player';
import { useSimilar } from '../../stores/similar';

/** "Change similar songs": swaps the suggestions for new ones while they are on. */
export function SimilarButton() {
  const t = useT();
  const busy = useSimilar((s) => s.busy);
  const visible = usePlayer((s) => s.similarOn && s.suggested.length > 0);
  if (!isNative || !visible) return null;
  return (
    <button
      className="btn small"
      disabled={busy}
      onClick={() => void useSimilar.getState().shuffleIn()}
    >
      {busy ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}{' '}
      {busy ? t('similar.working') : t('similar.buttonAgain')}
    </button>
  );
}
