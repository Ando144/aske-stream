import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { SpotifyGuide, type GuideTopic } from '../components/spotify/guide/SpotifyGuide';
import { ProgressStep } from '../components/spotify/run/ProgressStep';
import { ResultStep } from '../components/spotify/run/ResultStep';
import { ReviewStep } from '../components/spotify/run/ReviewStep';
import { SendToPhoneStep } from '../components/spotify/send/SendToPhoneStep';
import { CheckStep } from '../components/spotify/steps/CheckStep';
import { FileStep } from '../components/spotify/steps/FileStep';
import { LinkStep } from '../components/spotify/steps/LinkStep';
import { StartStep } from '../components/spotify/steps/StartStep';
import { Wizard } from '../components/spotify/Wizard';
import { useT, type Translate } from '../i18n';
import { isNative } from '../native/platform';
import { activeJob } from '../spotify/jobs';
import type { ReadPlaylist } from '../spotify/source';
import { useSpotifyImport, type ImportJob, type ImportStatus } from '../stores/spotifyImport';
import { toast } from '../stores/ui';

const TOTAL_STEPS = isNative ? 6 : 4;
const JOB_STEP: Record<ImportStatus, number> = {
  waiting: 4,
  searching: 4,
  review: 5,
  saving: 5,
  done: 6,
  failed: 6,
};

type Source = 'link' | 'file';

interface Entry {
  step: 'start' | Source | 'check' | 'send';
  source: Source;
  items: ReadPlaylist[];
}

const START: Entry = { step: 'start', source: 'link', items: [] };

function useEntry() {
  /** null = nothing being entered: the stored jobs (if any) decide what is shown. */
  const [entry, setEntry] = useState<Entry | null>(null);
  const [link, setLink] = useState({ text: '', nonce: 0 });
  const [, navigate] = useLocation();
  const refresh = new URLSearchParams(useSearch()).get('refresh');
  const pendingLink = useSpotifyImport((s) => s.pendingLink);

  useEffect(() => {
    if (pendingLink === null) return;
    setLink((prev) => ({ text: pendingLink, nonce: prev.nonce + 1 }));
    useSpotifyImport.getState().setRefreshTarget(null);
    setEntry({ ...START, step: 'link' });
    useSpotifyImport.getState().setPendingLink(null);
  }, [pendingLink]);

  useEffect(() => {
    if (!refresh) return;
    useSpotifyImport.getState().setRefreshTarget(refresh);
    setEntry({ ...START, step: 'file', source: 'file' });
    navigate('/spotify', { replace: true });
  }, [refresh, navigate]);

  // An abandoned "bring the new ones" must not capture the next, unrelated import.
  useEffect(() => () => useSpotifyImport.getState().setRefreshTarget(null), []);

  return { entry, setEntry, link };
}

async function startImport(t: Translate, items: ReadPlaylist[]): Promise<boolean> {
  const store = useSpotifyImport.getState();
  const before = new Set(store.jobs.map((j) => j.id));
  const refreshOf = store.refreshTarget;
  try {
    await store.add(items, refreshOf ? { refreshOf } : undefined);
  } catch (err) {
    console.error('Could not start the Spotify import', err);
    toast(t('spView.addFailed'), 'error');
    return false;
  }
  const created = useSpotifyImport.getState().jobs.some((j) => !before.has(j.id));
  if (refreshOf && !created) toast(t('spView.nothingNew'));
  return true;
}

interface EntryStepsProps {
  entry: Entry;
  link: { text: string; nonce: number };
  onChange(entry: Entry | null): void;
  onExit(): void;
}

function stepNumber(step: Entry['step']): number {
  if (step === 'start') return 1;
  if (step === 'check') return 3;
  return step === 'send' ? 4 : 2;
}

function EntrySteps(props: EntryStepsProps) {
  const [guide, setGuide] = useState<GuideTopic | null>(null);
  const { entry, onChange } = props;
  const guideDone = () => {
    if (entry.step === 'start') onChange({ ...entry, step: 'link', source: 'link' });
    setGuide(null);
  };
  const back = !guide && entry.step === 'start' ? props.onExit : undefined;
  return (
    <Wizard step={stepNumber(entry.step)} total={TOTAL_STEPS} onBack={back}>
      {guide && <SpotifyGuide topic={guide} onDone={guideDone} onBack={() => setGuide(null)} />}
      <div hidden={guide !== null}>
        <EntryScreen {...props} onGuide={setGuide} />
      </div>
    </Wizard>
  );
}

function EntryScreen({
  entry,
  link,
  onChange,
  onExit,
  onGuide,
}: EntryStepsProps & { onGuide(topic: GuideTopic): void }) {
  const go = (step: Entry['step']) => onChange({ ...entry, step });
  const openSource = (source: Source) => onChange({ ...entry, step: source, source });
  const read = (items: ReadPlaylist[]) => onChange({ ...entry, step: 'check', items });
  const leaveSource = () => {
    const refreshing = useSpotifyImport.getState().refreshTarget !== null;
    useSpotifyImport.getState().setRefreshTarget(null);
    if (refreshing) onExit();
    else go('start');
  };
  // Kept mounted under the check step, so pasted links are not lost when going back.
  const linkAlive = entry.step !== 'start' && entry.source === 'link';
  return (
    <>
      {entry.step === 'start' && (
        <StartStep
          onLink={() => openSource('link')}
          onFile={() => openSource('file')}
          onGuide={onGuide}
        />
      )}
      {linkAlive && (
        <div hidden={entry.step !== 'link'}>
          <LinkStep
            key={link.nonce}
            initialText={link.text}
            onRead={read}
            onFile={() => openSource('file')}
            onGuide={onGuide}
            onBack={leaveSource}
          />
        </div>
      )}
      {entry.step === 'file' && <FileStep onRead={read} onGuide={onGuide} onBack={leaveSource} />}
      {entry.step === 'check' && <Check entry={entry} onChange={onChange} />}
      {entry.step === 'send' && <SendToPhoneStep items={entry.items} onBack={() => go('check')} />}
    </>
  );
}

function Check({ entry, onChange }: { entry: Entry; onChange(entry: Entry | null): void }) {
  const t = useT();
  const starting = useRef(false);
  const confirm = async () => {
    if (!isNative) return onChange({ ...entry, step: 'send' });
    if (starting.current) return;
    starting.current = true;
    const started = await startImport(t, entry.items);
    starting.current = false;
    if (started) onChange(null);
  };
  return (
    <CheckStep
      items={entry.items}
      onRemove={(i) => onChange({ ...entry, items: entry.items.filter((_, n) => n !== i) })}
      onConfirm={() => void confirm()}
      onBack={() => onChange({ ...entry, step: entry.source })}
      confirmLabel={t(isNative ? 'spView.confirm.phone' : 'spView.confirm.web')}
    />
  );
}

function dismissAll(jobs: readonly ImportJob[]): void {
  for (const job of jobs) useSpotifyImport.getState().dismiss(job.id);
}

function Results({ jobs, onAnother }: { jobs: readonly ImportJob[]; onAnother(): void }) {
  const t = useT();
  const [, navigate] = useLocation();
  const [position, setPosition] = useState(0);
  const [seen, setSeen] = useState(1);
  const index = Math.min(position, jobs.length - 1);
  const show = (to: number) => {
    setPosition(to);
    setSeen((n) => Math.max(n, to + 1));
  };
  const listen = (playlistId: string) => {
    // Parts of a split playlist explain each other: they stay until all have been shown.
    if (seen >= jobs.length) dismissAll(jobs);
    navigate(`/playlist/${playlistId}`);
  };
  const another = () => {
    dismissAll(jobs);
    onAnother();
  };
  return (
    <>
      {jobs.length > 1 && (
        <p className="muted small">
          {t('spView.result.counter', { n: index + 1, total: jobs.length })}
        </p>
      )}
      <ResultStep key={jobs[index]!.id} job={jobs[index]!} onListen={listen} onAnother={another} />
      {jobs.length > 1 && (
        <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
          {index > 0 && (
            <button type="button" className="btn" onClick={() => show(index - 1)}>
              {t('spView.result.previous')}
            </button>
          )}
          {index < jobs.length - 1 && (
            <button type="button" className="btn primary" onClick={() => show(index + 1)}>
              {t('spView.result.next')}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function JobSteps({ jobs, onAnother }: { jobs: readonly ImportJob[]; onAnother(): void }) {
  const [, navigate] = useLocation();
  const leave = () => navigate('/download');
  const active = activeJob(jobs);
  if (!active) {
    return (
      <Wizard step={JOB_STEP.done} total={TOTAL_STEPS} onBack={leave}>
        <Results jobs={jobs} onAnother={onAnother} />
      </Wizard>
    );
  }
  const reviewing = active.status === 'review';
  return (
    <Wizard
      step={JOB_STEP[active.status]}
      total={TOTAL_STEPS}
      onBack={reviewing ? undefined : leave}
    >
      {reviewing ? (
        // Nothing to do on done: the job leaves 'review' and the next screen follows from it.
        <ReviewStep key={active.id} job={active} onDone={() => undefined} onBack={leave} />
      ) : (
        <ProgressStep job={active} />
      )}
    </Wizard>
  );
}

/** Assistant that brings playlists from Spotify, one decision per screen. */
export function SpotifyImportView() {
  const [, navigate] = useLocation();
  const { entry, setEntry, link } = useEntry();
  const jobs = useSpotifyImport((s) => s.jobs);
  if (!entry && jobs.length > 0) {
    return <JobSteps jobs={jobs} onAnother={() => setEntry(START)} />;
  }
  return (
    <EntrySteps
      entry={entry ?? START}
      link={link}
      onChange={setEntry}
      onExit={() => navigate('/download')}
    />
  );
}
