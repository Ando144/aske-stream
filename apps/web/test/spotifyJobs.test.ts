import { describe, expect, it } from 'vitest';
import type { TrackOutcome } from '@aske/shared/spotify/types';
import { activeJob, jobProgress, pendingReview, summarize } from '../src/spotify/jobs';
import type { ImportJob, ImportStatus } from '../src/stores/spotifyImport';

const pick = { videoId: 'v', title: 'v', author: 'a', thumbnail: '', score: 1 };
const doubtful = (choice?: string | null): TrackOutcome => ({
  kind: 'doubtful',
  candidates: [pick],
  ...(choice === undefined ? {} : { choice }),
});

function job(outcomes: (TrackOutcome | null)[], status: ImportStatus = 'review'): ImportJob {
  const tracks = outcomes.map((_, i) => ({ title: `t${i}`, artists: ['a'], durationMs: 0 }));
  return {
    id: status,
    source: { name: 'L', tracks },
    maybeTruncated: false,
    refreshOf: null,
    status,
    outcomes,
    playlistId: null,
    summary: null,
  };
}

describe('spotify jobs', () => {
  const outcomes: (TrackOutcome | null)[] = [
    { kind: 'library', trackId: 'x' },
    { kind: 'sure', pick },
    doubtful(),
    doubtful('v'),
    doubtful(null),
    { kind: 'missing' },
    { kind: 'missing', failed: true },
    null,
  ];

  it('counts progress', () => {
    expect(jobProgress(job(outcomes))).toEqual({ done: 7, total: 8, doubtful: 3, unanswered: 1 });
  });

  it('lists only the unanswered doubtful songs', () => {
    expect(pendingReview(job(outcomes))).toEqual([2]);
    expect(pendingReview(job([]))).toEqual([]);
  });

  it('summarizes, with failed searches and songs without outcome as missing', () => {
    const j = job(outcomes);
    expect(summarize(j, 3)).toEqual({
      fromLibrary: 1,
      queued: 2,
      skipped: 2,
      overflow: 3,
      missing: [j.source.tracks[5], j.source.tracks[6], j.source.tracks[7]],
      failed: [1],
    });
  });

  it('counts apart the searches that failed, as positions in the missing list', () => {
    const failed: TrackOutcome = { kind: 'missing', failed: true };
    const j = job([failed, { kind: 'sure', pick }, { kind: 'missing' }, failed]);
    expect(summarize(j, 0).failed).toEqual([0, 2]);
    expect(summarize(job([{ kind: 'missing' }]), 0).failed).toEqual([]);
  });

  it('picks the first job that is not over', () => {
    const jobs = [job([], 'done'), job([], 'failed'), job([], 'review'), job([], 'waiting')];
    expect(activeJob(jobs)?.status).toBe('review');
    expect(activeJob(jobs.slice(0, 2))).toBeNull();
  });
});
