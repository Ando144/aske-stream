import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { FileUp } from 'lucide-react';
import { useT } from '../../../i18n';
import { fileErrorText } from '../../../spotify/readErrors';
import { readSpotifyFiles, type FileError, type ReadPlaylist } from '../../../spotify/source';
import { HelpButton } from '../../HelpSheet';
import type { GuideTopic } from '../guide/SpotifyGuide';
import { StepFrame } from './StartStep';

interface FileStepProps {
  onRead(items: ReadPlaylist[]): void;
  onGuide(topic: GuideTopic): void;
  onBack(): void;
}

type FilesResult = Awaited<ReturnType<typeof readSpotifyFiles>>;

function useFileReader(onRead: (items: ReadPlaylist[]) => void) {
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<FilesResult | null>(null);
  // Leaving the step while a file is being read must not move the wizard later.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function read(files: File[]) {
    if (files.length === 0) return;
    setResult(null);
    setReading(true);
    const next = await readSpotifyFiles(files);
    if (!alive.current) return;
    setReading(false);
    if (next.errors.length === 0 && next.playlists.length > 0) onRead(next.playlists);
    else setResult(next);
  }

  return { reading, result, read };
}

export function FileStep({ onRead, onGuide, onBack }: FileStepProps) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const { reading, result, read } = useFileReader(onRead);

  function onPicked(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    // Cleared so that picking the same file again after an error fires a change.
    e.target.value = '';
    void read(files);
  }

  return (
    <StepFrame title="spStart.file.title" text="spStart.file.text" onBack={onBack}>
      <input
        ref={input}
        type="file"
        accept=".csv,.zip,text/csv,application/zip"
        multiple
        hidden
        onChange={onPicked}
      />
      <button
        type="button"
        className="btn primary sp-step-main sp-step-big"
        disabled={reading}
        onClick={() => input.current?.click()}
      >
        <FileUp size={24} aria-hidden /> {t(reading ? 'spStart.file.reading' : 'spStart.file.pick')}
      </button>
      {result && <FileErrors result={result} onContinue={() => onRead(result.playlists)} />}
      <button type="button" className="help-link sp-step-link" onClick={() => onGuide('exportify')}>
        {t('spStart.file.guideExportify')}
      </button>
      <button type="button" className="help-link sp-step-link" onClick={() => onGuide('liked')}>
        {t('spStart.file.guideLiked')}
      </button>
      <div className="sp-step-aside">
        <strong>{t('spStart.file.transferTitle')}</strong>
        <p className="muted small">{t('spStart.file.transferText')}</p>
        <HelpButton id="spotify-exportify" label={t('spStart.file.help')} />
      </div>
    </StepFrame>
  );
}

function FileErrors({ result, onContinue }: { result: FilesResult; onContinue(): void }) {
  const t = useT();
  return (
    <div className="sp-step-errors" role="alert">
      {result.errors.map((e: { fileName: string; error: FileError }, i) => (
        <div key={i} className="sp-step-error">
          <strong className="sp-step-break">{e.fileName}</strong>
          <p>{t(fileErrorText(e.error))}</p>
        </div>
      ))}
      {result.playlists.length > 0 && (
        <button type="button" className="btn primary sp-step-main" onClick={onContinue}>
          {t('spStart.link.continueWith', { count: result.playlists.length })}
        </button>
      )}
    </div>
  );
}
