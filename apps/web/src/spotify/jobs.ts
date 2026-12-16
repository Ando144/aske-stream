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
