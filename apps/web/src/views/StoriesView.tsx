import { useCallback, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'wouter';
import { CloseButton } from '../components/stories/StoryControls';
import { StoryPlayer } from '../components/stories/StoryPlayer';
import { useT } from '../i18n';
import type { Insights } from '../stats/insights';
import { useStoryDeck, useStoryMusic, useYearInsights } from '../stories/useStories';
import '../stories.css';

/** Back to where the person came from; straight to the Recap if the app opened here. */
function useClose(): () => void {
  const [, navigate] = useLocation();
  return useCallback(() => {
    const { navigation } = window as { navigation?: { canGoBack: boolean } };
    if (navigation?.canGoBack ?? history.length > 1) history.back();
    else navigate('/recap', { replace: true });
  }, [navigate]);
}

/** Over the whole app, which cannot be reached meanwhile. */
function Theatre({ children }: { children: ReactNode }) {
  const t = useT();
  useEffect(() => {
    const app = document.getElementById('root');
    if (!app) return;
    app.inert = true;
    return () => {
      app.inert = false;
    };
  }, []);
  return createPortal(
    <div
      className="stories"
      role="dialog"
      aria-modal="true"
      aria-label={t('stories.title')}
      // A button pressed with the mouse does not keep the focus: space pauses, not presses it again.
      onMouseDown={(e) => e.preventDefault()}
    >
      {children}
    </div>,
    document.body,
  );
}

function Loading({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <div className="stories-loading">
      <CloseButton onClose={onClose} />
      <p role="status">{t('stories.loading')}</p>
    </div>
  );
}

function Stories({ year, insights }: { year: number; insights: Insights }) {
  const close = useClose();
  const { music, inJam } = useStoryMusic();
  const deck = useStoryDeck(year, insights);
  return (
    <Theatre>
      {deck ? (
        <StoryPlayer deck={deck} music={music} inJam={inJam} onClose={close} />
      ) : (
        <Loading onClose={close} />
      )}
    </Theatre>
  );
}

export function StoriesView({ year }: { year: string }) {
  const insights = useYearInsights(year);
  return insights && <Stories year={Number(year)} insights={insights} />;
}
