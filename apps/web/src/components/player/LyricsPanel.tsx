import { useEffect, useRef } from 'react';
import { HelpButton } from '../HelpSheet';
import { useT } from '../../i18n';
import { lineAt } from '../../lyrics/lrc';
import { useLyrics } from '../../stores/lyrics';
import { useConnectivity } from '../../stores/connectivity';
import { usePlayer } from '../../stores/player';
import { usePrefs } from '../../stores/prefs';
import { usePlayingInfo } from './usePlayingInfo';
import '../../lyrics.css';

const MESSAGES = {
  loading: 'lyrics.loading',
  none: 'lyrics.none',
  offline: 'lyrics.offline',
  error: 'lyrics.error',
  instrumental: 'lyrics.instrumental',
} as const;

/** Lyrics card of the full screen player (synced lines follow the song, plain text just shows). */
export function LyricsPanel() {
  const t = useT();
  const enabled = usePrefs((s) => s.lyricsEnabled);
  const info = usePlayingInfo();
  const status = useLyrics((s) => s.status);
  const trackId = info.kind === 'track' ? info.trackId : null;
  const online = useConnectivity((s) => s.status === 'online');
  const active = enabled && trackId !== null;

  useEffect(() => {
    if (active) void useLyrics.getState().load(trackId);
    // `load` ignores finished songs, so coming back online only retries offline or failed ones.
  }, [active, trackId, online]);

  if (!active || status === 'idle') return null;
  return (
    <section className="lyrics-card" aria-label={t('lyrics.title')}>
      <div className="row">
        <h3 className="grow lyrics-title">{t('lyrics.title')}</h3>
        <HelpButton id="lyrics" label={t('lyrics.title')} />
      </div>
      <LyricsBody trackId={trackId} />
      <div className="faint small lyrics-credit">{t('lyrics.credit')}</div>
    </section>
  );
}

function LyricsBody({ trackId }: { trackId: string }) {
  const t = useT();
  const status = useLyrics((s) => s.status);
  const plain = useLyrics((s) => s.plain);
  if (status === 'synced') return <SyncedLines />;
  if (status === 'plain') {
    return (
      <>
        <div className="lyrics-box lyrics-plain">{plain}</div>
        <div className="faint small">{t('lyrics.notSynced')}</div>
      </>
    );
  }
  if (status === 'idle') return null;
  return (
    <div className="muted lyrics-message">
      {t(MESSAGES[status])}
      {status === 'error' && (
        <div>
          <button className="btn small" onClick={() => void useLyrics.getState().load(trackId)}>
            {t('lyrics.retry')}
          </button>
        </div>
      )}
    </div>
  );
}

function SyncedLines() {
  const lines = useLyrics((s) => s.lines);
  const position = usePlayer((s) => s.position);
  const current = lineAt(lines, position * 1000);
  const currentRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    currentRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [current]);

  return (
    <div className="lyrics-box">
      {lines.map((line, i) => (
        <button
          key={i}
          ref={i === current ? currentRef : undefined}
          className={`lyrics-line${i === current ? ' current' : ''}`}
          aria-current={i === current ? 'true' : undefined}
          onClick={() => usePlayer.getState().seek(line.timeMs / 1000)}
        >
          {line.text || '♪'}
        </button>
      ))}
    </div>
  );
}
