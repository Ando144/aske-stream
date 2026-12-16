import { useEffect, useRef, useState } from 'react';
import { ClipboardPaste } from 'lucide-react';
import { useT } from '../../../i18n';
import { errorAction, linksIn, type ErrorAction } from '../../../spotify/readErrors';
import { readSpotifyLink, type ReadError, type ReadPlaylist } from '../../../spotify/source';
import { GeneratedArt } from '../../art/GeneratedArt';
import type { GuideTopic } from '../guide/SpotifyGuide';
import { StepFrame } from './StartStep';

interface Failure {
  link: string;
  error: ReadError;
}

interface ReadResult {
  items: ReadPlaylist[];
  failures: Failure[];
}

interface LinkStepProps {
  initialText: string;
  onRead(items: ReadPlaylist[]): void;
  onFile(): void;
  onGuide(topic: GuideTopic): void;
  onBack(): void;
}

function useLinkReader(onRead: (items: ReadPlaylist[]) => void) {
  const [progress, setProgress] = useState<{ n: number; total: number } | null>(null);
  const [result, setResult] = useState<ReadResult | null>(null);
  // Leaving the step while a playlist is being read must not move the wizard later.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function read(text: string) {
    const links = linksIn(text);
    const next: ReadResult = { items: [], failures: [] };
    setResult(null);
    for (const [i, link] of links.entries()) {
      setProgress({ n: i + 1, total: links.length });
      const res = await readSpotifyLink(link);
      if (!alive.current) return;
      if (res.ok) next.items.push(...res.playlists);
      else next.failures.push({ link, error: res.error });
    }
    setProgress(null);
    const needsAnswer = next.failures.length > 0 || next.items.some((i) => i.maybeTruncated);
    if (needsAnswer) setResult(next);
    else if (next.items.length > 0) onRead(next.items);
  }

  return { progress, result, read, clear: () => setResult(null) };
}

export function LinkStep({ initialText, onRead, onFile, onGuide, onBack }: LinkStepProps) {
  const t = useT();
  const [text, setText] = useState(initialText);
  const { progress, result, read, clear } = useLinkReader(onRead);

  if (result && result.failures.length === 0) {
    return (
      <TruncatedQuestion
        items={result.items}
        onFile={onFile}
        onKeep={() => onRead(result.items)}
        onBack={clear}
      />
    );
  }
  const change = (value: string) => {
    setText(value);
    clear();
  };
  return (
    <StepFrame title="spStart.link.title" text="spStart.link.text" onBack={onBack}>
      <LinkField value={text} disabled={progress !== null} onChange={change} />
      {progress ? (
        <div className="sp-step-busy" role="status">
          <strong>{t('spStart.link.reading', progress)}</strong>
          <span className="faint small">{t('spStart.link.readingWait')}</span>
        </div>
      ) : (
        <button
          type="button"
          className="btn primary sp-step-main"
          disabled={!text.trim()}
          onClick={() => void read(text)}
        >
          {t('spStart.link.read')}
        </button>
      )}
      {result && (
        <Failures
          result={result}
          onFile={onFile}
          onGuide={onGuide}
          onRetry={() => void read(text)}
          onContinue={() => onRead(result.items)}
        />
      )}
    </StepFrame>
  );
}

function LinkField({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange(value: string): void;
}) {
  const t = useT();
  const [pasteFailed, setPasteFailed] = useState(false);

  async function paste() {
    setPasteFailed(false);
    try {
      const copied = (await navigator.clipboard.readText()).trim();
      if (!copied) setPasteFailed(true);
      else onChange(value.trim() ? `${value.trim()}\n${copied}` : copied);
    } catch (err) {
      console.warn(err);
      setPasteFailed(true);
    }
  }

  return (
    <>
      <textarea
        className="input sp-step-field"
        rows={3}
        aria-label={t('spStart.link.field')}
        placeholder={t('spStart.link.placeholder')}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      <button type="button" className="btn" disabled={disabled} onClick={() => void paste()}>
        <ClipboardPaste size={18} aria-hidden /> {t('spStart.link.paste')}
      </button>
      {pasteFailed && (
        <p className="error-text" role="alert">
          {t('spStart.link.pasteFailed')}
        </p>
      )}
    </>
  );
}

interface FailuresProps {
  result: ReadResult;
  onFile(): void;
  onGuide(topic: GuideTopic): void;
  onRetry(): void;
  onContinue(): void;
}

function Failures({ result, onFile, onGuide, onRetry, onContinue }: FailuresProps) {
  const t = useT();
  const run: Record<NonNullable<ErrorAction['action']>, () => void> = {
    guideMakePublic: () => onGuide('makePublic'),
    guideCopyLink: () => onGuide('copyLink'),
    file: onFile,
    retry: onRetry,
    updateApp: onRetry,
  };
  return (
    <div className="sp-step-errors" role="alert">
      <h3>{t('spStart.link.failedTitle')}</h3>
      {result.failures.map(({ link, error }) => {
        const { text, action, actionLabel } = errorAction(error);
        return (
          <div key={link} className="sp-step-error">
            <span className="faint small sp-step-break">{link}</span>
            <p>{t(text)}</p>
            {action && actionLabel && (
              <button type="button" className="btn small" onClick={run[action]}>
                {t(actionLabel)}
              </button>
            )}
          </div>
        );
      })}
      {result.items.length > 0 && (
        <button type="button" className="btn primary sp-step-main" onClick={onContinue}>
          {t('spStart.link.continueWith', { count: result.items.length })}
        </button>
      )}
    </div>
  );
}

function TruncatedQuestion({
  items,
  onFile,
  onKeep,
  onBack,
}: {
  items: ReadPlaylist[];
  onFile(): void;
  onKeep(): void;
  onBack(): void;
}) {
  const t = useT();
  const truncated = items.filter((item) => item.maybeTruncated);
  return (
    <section className="sp-step">
      <button type="button" className="btn sp-step-back" onClick={onBack}>
        {t('spStart.back')}
      </button>
      <h2>{t('spStart.truncated.title')}</h2>
      {truncated.map(({ playlist }, i) => (
        <div key={i} className="sp-step-note">
          <GeneratedArt seed={playlist.name} kind="playlist" size={48} />
          <p>{t('spStart.truncated.text', { name: playlist.name })}</p>
        </div>
      ))}
      <button type="button" className="btn primary sp-step-main" onClick={onFile}>
        {t('spStart.truncated.useFile')}
      </button>
      <button type="button" className="btn sp-step-main" onClick={onKeep}>
        {t('spStart.truncated.keep')}
      </button>
    </section>
  );
}
