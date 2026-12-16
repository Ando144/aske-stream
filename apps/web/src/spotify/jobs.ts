import type { ImportJob, ImportSummary } from '../stores/spotifyImport';

export function pendingReview(j: ImportJob): number[] {
  return j.outcomes.flatMap((o, i) =>
    o?.kind === 'doubtful' && o.choice === undefined ? [i] : [],
  );
}

export function jobProgress(j: ImportJob): {
  done: number;
  total: number;
  doubtful: number;
  unanswered: number;
} {
  return {
    done: j.outcomes.filter((o) => o !== null).length,
    total: j.source.tracks.length,
    doubtful: j.outcomes.filter((o) => o?.kind === 'doubtful').length,
    unanswered: pendingReview(j).length,
  };
}

export function summarize(j: ImportJob, overflow: number): ImportSummary {
  const summary: ImportSummary = {
    fromLibrary: 0,
    queued: 0,
    skipped: 0,
    overflow,
    missing: [],
    failed: [],
  };
  j.source.tracks.forEach((track, i) => {
    const outcome = j.outcomes[i];
    if (outcome?.kind === 'missing' && outcome.failed) summary.failed.push(summary.missing.length);
    if (!outcome || outcome.kind === 'missing') summary.missing.push(track);
    else if (outcome.kind === 'library') summary.fromLibrary++;
    else if (outcome.kind === 'sure' || outcome.choice) summary.queued++;
    else summary.skipped++;
  });
  return summary;
}

export function activeJob(jobs: readonly ImportJob[]): ImportJob | null {
  return jobs.find((j) => j.status !== 'done' && j.status !== 'failed') ?? null;
}

export type ImportCardState =
  | { kind: 'waiting' }
  | { kind: 'searching'; done: number; total: number }
  | { kind: 'review'; count: number }
  | { kind: 'saving' }
  | { kind: 'done'; brought: number; missing: number; failedSearches: number }
  | { kind: 'failed' };

export function importCardState(job: ImportJob): ImportCardState {
  switch (job.status) {
    case 'waiting':
    case 'saving':
    case 'failed':
      return { kind: job.status };
    case 'searching': {
      const { done, total } = jobProgress(job);
      return { kind: 'searching', done, total };
    }
    case 'review':
      return { kind: 'review', count: jobProgress(job).doubtful };
    case 'done': {
      const { summary } = job;
      if (!summary) return { kind: 'failed' };
      return {
        kind: 'done',
        brought: summary.fromLibrary + summary.queued,
        missing: summary.missing.length - summary.failed.length,
        failedSearches: summary.failed.length,
      };
    }
  }
}
