import { useEffect, useState } from 'react';
import { ChevronDown, EllipsisVertical, Moon } from 'lucide-react';
import { useT } from '../../i18n';
import { usePlayer } from '../../stores/player';
import { useSleepTimer } from '../../stores/sleepTimer';
import { SleepTimerSheet } from '../SleepTimerSheet';
import { SwipeTrack } from '../gestures/SwipeTrack';
import { useSwipe } from '../gestures/useSwipe';
import { useUi } from '../../stores/ui';
import { Artwork } from './Artwork';
import { SeekBar, TransportControls, VolumeControl } from './Controls';
import { LikeButton } from './MiniPlayer';
import { canChangeSong, changeSong, NeighbourCard } from './Neighbour';
import { LyricsPanel } from './LyricsPanel';
import { QueuePanel } from './QueuePanel';
import { SparkButton } from './SparkButton';
import { TasteConsentSheet } from './TasteConsentSheet';
import { usePlayingInfo, type CurrentInfo } from './usePlayingInfo';

export function NowPlaying() {
  const t = useT();
  const isOpen = useUi((s) => s.nowPlayingOpen);
  const info = usePlayingInfo();
  const context = usePlayer((s) => s.contextInfo);
  const sleepActive = useSleepTimer((s) => s.endsAt !== null || s.endOfTrack);
  const [sleepOpen, setSleepOpen] = useState(false);
  const [tasteAsk, setTasteAsk] = useState(false);

  // The Android back button should minimise the player, not leave the page:
  // opening pushes a history entry and "back" (button or gesture) pops it.
  const close = () => {
    if (history.state?.nowPlaying) history.back();
    else useUi.getState().setNowPlayingOpen(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    if (!history.state?.nowPlaying) history.pushState({ nowPlaying: true }, '');
    const onPop = () => useUi.getState().setNowPlayingOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  // Nothing left to show (the song was deleted): close for real, or the next song would open it.
  const isEmpty = info.kind === 'none';
  useEffect(() => {
    if (isOpen && isEmpty) close();
  }, [isOpen, isEmpty]);

  if (!isOpen || isEmpty) return null;

  return (
    <div
      className="now-playing"
      role="dialog"
      aria-modal="true"
      aria-label={t('player.nowPlaying')}
    >
      <div className="np-inner">
        <div className="row">
          <button className="icon-btn" onClick={close} aria-label={t('player.minimize')}>
            <ChevronDown size={26} />
          </button>
          <div className="grow small muted ellipsis" style={{ textAlign: 'center' }}>
            {info.kind === 'radio' ? t('player.radio') : (context?.label ?? t('player.nowPlaying'))}
          </div>
          <button
            className="icon-btn"
            onClick={() => setSleepOpen(true)}
            aria-label={t('sleep.title')}
            style={sleepActive ? { color: 'var(--accent)' } : undefined}
          >
            <Moon size={22} />
          </button>
          {info.kind === 'track' ? (
            <button
              className="icon-btn"
              onClick={() => useUi.getState().openTrackMenu(info.trackId!)}
              aria-label={t('common.more')}
            >
              <EllipsisVertical size={22} />
            </button>
          ) : (
            <span style={{ width: 40 }} />
          )}
        </div>

        <SwipeableSong info={info} onAskTaste={() => setTasteAsk(true)} />

        <SeekBar />
        <TransportControls big />
        <VolumeControl />
        <LyricsPanel />
        {info.kind === 'track' && <QueuePanel />}
      </div>
      {sleepOpen && (
        <SleepTimerSheet
          onClose={() => setSleepOpen(false)}
          allowEndOfTrack={info.kind === 'track'}
        />
      )}
      {tasteAsk && <TasteConsentSheet onClose={() => setTasteAsk(false)} />}
    </div>
  );
}

/** Cover and title: the only part of the full screen player that can be swiped. */
function SwipeableSong({ info, onAskTaste }: { info: CurrentInfo; onAskTaste: () => void }) {
  const t = useT();
  const { dx, phase, width, handlers } = useSwipe({ onSwipe: changeSong, allows: canChangeSong });
  const preparing = usePlayer((s) => s.preparingId !== null && s.preparingId === s.currentId);
  return (
    <div
      className="np-swipe"
      role="group"
      aria-label={t('player.swipeLabel')}
      tabIndex={0}
      {...handlers}
    >
      <SwipeTrack
        dx={dx}
        phase={phase}
        width={width}
        neighbour={(direction) => <NeighbourCard direction={direction} variant="big" />}
      >
        <Artwork
          info={info}
          size={0}
          className={`np-art${info.kind === 'radio' ? ' radio' : ''}`}
        />
        <div className="row">
          <div className="grow">
            <div className="np-title ellipsis">{info.title}</div>
            <div className="muted ellipsis">{info.subtitle}</div>
            {preparing && <div className="preparing-line ellipsis">{t('similar.preparing')}</div>}
          </div>
          {info.kind === 'track' && (
            // Pressing the spark or the heart must not start a drag.
            <span className="row" onPointerDown={(e) => e.stopPropagation()}>
              <SparkButton onAsk={onAskTaste} />
              <LikeButton
                trackId={info.trackId!}
                liked={info.liked}
                size={24}
                suggestionId={info.suggestionId}
              />
            </span>
          )}
        </div>
      </SwipeTrack>
    </div>
  );
}
