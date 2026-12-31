import { Share2, Volume2, VolumeX, X } from 'lucide-react';
import type { RefObject } from 'react';
import { useT } from '../../i18n';

export function CloseButton({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <button className="stories-button" onClick={onClose} aria-label={t('stories.close')}>
      <X />
    </button>
  );
}

interface TopProps {
  bars: RefObject<HTMLDivElement | null>;
  count: number;
  started: boolean;
  /** Null when there is no music to mute. */
  muted: boolean | null;
  sharing: boolean;
  onMute: () => void;
  onShare: () => void;
  onClose: () => void;
}

/** Progress bars and buttons, over the strip of each scene that is left free. */
export function StoryTop({ bars, count, started, muted, sharing, ...on }: TopProps) {
  const t = useT();
  return (
    <div className="stories-top">
      <div className="stories-bars" ref={bars} aria-hidden="true" hidden={!started}>
        {Array.from({ length: count }, (_, i) => (
          <span key={i}>
            <i />
          </span>
        ))}
      </div>
      <div className="stories-buttons">
        {started && muted !== null && (
          <button
            className="stories-button"
            onClick={on.onMute}
            aria-label={t(muted ? 'stories.unmute' : 'stories.mute')}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
        )}
        {started && (
          <button
            className="stories-button"
            onClick={on.onShare}
            disabled={sharing}
            aria-label={t('stories.share')}
          >
            <Share2 />
          </button>
        )}
        <CloseButton onClose={on.onClose} />
      </div>
    </div>
  );
}

interface ActionsProps {
  started: boolean;
  last: boolean;
  still: boolean;
  sharing: boolean;
  onStart: () => void;
  onShare: () => void;
  onAgain: () => void;
}

/** Under the picture, so nothing of it is covered: "Start" on the cover, two buttons at the end. */
export function StoryActions({ started, last, still, sharing, ...on }: ActionsProps) {
  const t = useT();
  if (!started) {
    return (
      <div className="stories-actions">
        <p className="stories-hint">{t(still ? 'stories.hint.still' : 'stories.hint')}</p>
        <button className="btn primary" onClick={on.onStart} autoFocus>
          {t('stories.start')}
        </button>
      </div>
    );
  }
  if (!last) return null;
  return (
    <div className="stories-actions">
      <button className="btn primary" onClick={on.onShare} disabled={sharing}>
        {t('stories.shareSummary')}
      </button>
      <button className="btn stories-again" onClick={on.onAgain}>
        {t('stories.again')}
      </button>
    </div>
  );
}
