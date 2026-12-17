import { searchQueryFor } from '@aske/shared/spotify/match';
import { SPOTIFY_LIMITS, type SourceTrack } from '@aske/shared/spotify/types';
import { Play, RotateCw, Search } from 'lucide-react';
import { useLocation } from 'wouter';
import { useT } from '../../../i18n';
import { splitNotices, type SplitNotice } from '../../../spotify/readErrors';
import { useLibrary } from '../../../stores/library';
import {
  useSpotifyImport,
  type ImportJob,
  type ImportSummary,
} from '../../../stores/spotifyImport';
import { GeneratedArt } from '../../art/GeneratedArt';
import { HelpButton } from '../../HelpSheet';
import '../../../spotifyRun.css';

const PART_NAME = /^(.+) · (\d+)$/;

/** The parts of one split playlist are queued together and in order. */
function partsAround(jobs: readonly ImportJob[], job: ImportJob): ImportJob[] {
  if (job.split) return jobs.filter((j) => j.split?.id === job.split?.id);
  const at = jobs.findIndex((j) => j.id === job.id);
  const match = PART_NAME.exec(job.source.name);
  if (at === -1 || !match || job.refreshOf) return [job];
  const isPart = (other: ImportJob | undefined, offset: number) => {
    const found = other && !other.refreshOf ? PART_NAME.exec(other.source.name) : null;
    return found?.[1] === match[1] && Number(found?.[2]) === Number(match[2]) + offset;
  };
  let first = at;
  while (isPart(jobs[first - 1], first - 1 - at)) first--;
  let last = at;
  while (isPart(jobs[last + 1], last + 1 - at)) last++;
  return jobs.slice(first, last + 1);
}

function SplitExplanation({ job }: { job: ImportJob }) {
  const t = useT();
  const jobs = useSpotifyImport((s) => s.jobs);
  const playlists = useLibrary((s) => s.playlists);
  const parts = partsAround(jobs, job);
  const notice: SplitNotice | undefined = splitNotices(
    parts.map((j) => ({ playlist: j.source, maybeTruncated: j.maybeTruncated, split: j.split })),
  )[0];
  if (!notice) return null;
  // A saved part may have got another name if that one was already taken.
  const names = parts.map(
    (j) => playlists.find((p) => p.id === j.playlistId)?.name ?? j.source.name,
  );
  return (
    <div className="sp-run-box accent">
      <p>
        {t(names.length < notice.parts ? 'spRun.result.splitSome' : 'spRun.result.split', {
          name: notice.name,
          tracks: notice.tracks,
          max: SPOTIFY_LIMITS.playlistMaxTracks,
          count: notice.parts,
        })}
      </p>
      <ul className="sp-run-list">
        {names.map((name, i) => (
          <li key={parts[i]!.id} className="sp-run-row">
            <GeneratedArt seed={name} kind="playlist" size={28} />
            <span className="sp-run-info">{name}</span>
          </li>
        ))}
      </ul>
      {parts.some((j) => j.status !== 'done' && j.status !== 'failed') && (
        <p className="muted small">{t('spRun.result.splitPending')}</p>
      )}
    </div>
  );
}

function Totals({ summary }: { summary: ImportSummary }) {
  const t = useT();
  const { fromLibrary, queued, skipped, overflow } = summary;
  return (
    <>
      {fromLibrary + queued > 0 && (
        <p>
          {t('spRun.result.brought', { count: fromLibrary + queued })}
          {fromLibrary > 0 && ` ${t('spRun.result.had', { count: fromLibrary })}`}
        </p>
      )}
      {queued > 0 && <p>{t('spRun.result.downloading', { count: queued })}</p>}
      {skipped > 0 && <p className="muted">{t('spRun.result.skipped', { count: skipped })}</p>}
      {overflow > 0 && (
        <p className="sp-run-box accent">{t('spRun.result.overflow', { count: overflow })}</p>
      )}
    </>
  );
}

function MissingRow({ track }: { track: SourceTrack }) {
  const t = useT();
  const [, navigate] = useLocation();
  const artists = track.artists.join(', ');
  return (
    <li className="sp-run-row">
      <GeneratedArt seed={`${track.title}|${artists}`} kind="song" size={48} />
      <div className="sp-run-info">
        <span className="card-title">{track.title}</span>
        <span className="muted small">{artists}</span>
      </div>
      <button
        type="button"
        className="btn small"
        onClick={() => navigate(`/download?q=${encodeURIComponent(searchQueryFor(track))}`)}
      >
        <Search size={16} aria-hidden /> {t('spRun.result.search')}
      </button>
    </li>
  );
}

function Missing({ tracks }: { tracks: readonly SourceTrack[] }) {
  const t = useT();
  if (tracks.length === 0) return null;
  return (
    <div className="sp-run-box">
      <h3>{t('spRun.result.missing', { count: tracks.length })}</h3>
      <p className="muted small">{t('spRun.result.missingText')}</p>
      <ul className="sp-run-list">
        {tracks.map((track, i) => (
          <MissingRow key={`${i}:${track.title}`} track={track} />
        ))}
      </ul>
      <div>
        <HelpButton id="spotify-missing" label={t('spRun.result.help')} />
      </div>
    </div>
  );
}

function SearchFailed({ jobId, count }: { jobId: string; count: number }) {
  const t = useT();
  if (count === 0) return null;
  return (
    <div className="sp-run-box accent" role="status">
      <p>{t('spRun.result.searchFailed', { count })}</p>
      <div>
        <button
          type="button"
          className="btn"
          onClick={() => useSpotifyImport.getState().retrySearch(jobId)}
        >
          <RotateCw size={16} aria-hidden /> {t('spRun.result.searchAgain', { count })}
        </button>
      </div>
    </div>
  );
}

function Failed({ job, onAnother }: { job: ImportJob; onAnother(): void }) {
  const t = useT();
  return (
    <section className="sp-run">
      <div className="sp-run-head">
        <GeneratedArt seed={job.source.name} kind="playlist" size={56} />
        <h2 className="sp-run-info">{t('spRun.result.failedTitle')}</h2>
      </div>
      <p>{t('spRun.result.failedText', { name: job.source.name })}</p>
      <SearchFailed
        jobId={job.id}
        count={job.outcomes.filter((o) => o?.kind === 'missing' && o.failed).length}
      />
      <button type="button" className="btn primary sp-run-main" onClick={onAnother}>
        {t('spRun.result.retry')}
      </button>
    </section>
  );
}

interface ResultStepProps {
  job: ImportJob;
  onListen(playlistId: string): void;
  onAnother(): void;
}

export function ResultStep({ job, onListen, onAnother }: ResultStepProps) {
  const t = useT();
  const { summary, playlistId } = job;
  if (job.status === 'failed' || !summary) return <Failed job={job} onAnother={onAnother} />;
  const brought = summary.fromLibrary + summary.queued;
  return (
    <section className="sp-run">
      <div className="sp-run-head">
        <GeneratedArt seed={job.source.name} kind="playlist" size={56} />
        <div className="sp-run-info">
          <h2>{t(brought > 0 ? 'spRun.result.title' : 'spRun.result.noneTitle')}</h2>
          <span className="muted">{job.source.name}</span>
        </div>
      </div>
      <Totals summary={summary} />
      <SplitExplanation job={job} />
      {playlistId && brought > 0 && (
        <button
          type="button"
          className="btn primary sp-run-main"
          onClick={() => onListen(playlistId)}
        >
          <Play size={18} aria-hidden /> {t('spRun.result.listen')}
        </button>
      )}
      <SearchFailed jobId={job.id} count={summary.failed.length} />
      <Missing tracks={summary.missing.filter((_, i) => !summary.failed.includes(i))} />
      <button type="button" className="btn sp-run-main" onClick={onAnother}>
        {t('spRun.result.another')}
      </button>
    </section>
  );
}
