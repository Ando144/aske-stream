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

/** Only these states get a card: when nothing is found the player looks as if lyrics did not exist. */
const VISIBLE = new Set(['synced', 'plain', 'error']);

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

  if (!active || !VISIBLE.has(status)) return null;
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
  return (
    <div className="muted lyrics-message">
      {t('lyrics.error')}
      <div>
        <button className="btn small" onClick={() => void useLyrics.getState().load(trackId)}>
          {t('lyrics.retry')}
        </button>
      </div>
    </div>
  );
}

function SyncedLines() {
  const lines = useLyrics((s) => s.lines);
  const position = usePlayer((s) => s.position);
  const current = lineAt(lines, position * 1000);
  const boxRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLButtonElement>(null);

  // Scrolls only the lyrics box: scrollIntoView would also drag the whole screen down to it.
  useEffect(() => {
    const box = boxRef.current;
    const line = currentRef.current;
    if (!box || !line) return;
    const top = line.offsetTop - (box.clientHeight - line.offsetHeight) / 2;
    box.scrollTo?.({ top, behavior: 'smooth' });
  }, [current]);

  return (
    <div className="lyrics-box" ref={boxRef}>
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
