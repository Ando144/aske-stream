import { describe, expect, it } from 'vitest';
import type { TrackOutcome } from '@aske/shared/spotify/types';
import {
  activeJob,
  importCardState,
  jobProgress,
  pendingReview,
  summarize,
} from '../src/spotify/jobs';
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

describe('importCardState', () => {
  const outcomes = [doubtful(), doubtful('v'), { kind: 'sure', pick } as const, null];

  it.each([
    ['waiting', { kind: 'waiting' }],
    ['searching', { kind: 'searching', done: 3, total: 4 }],
    ['review', { kind: 'review', count: 2 }],
    ['saving', { kind: 'saving' }],
    ['failed', { kind: 'failed' }],
    ['done', { kind: 'failed' }],
  ] as const)('%s without summary', (status, expected) => {
    expect(importCardState(job(outcomes, status))).toEqual(expected);
  });

  it('counts brought songs and keeps failed searches apart from the missing ones', () => {
    const track = { title: 't', artists: ['a'], durationMs: 0 };
    const summary = {
      fromLibrary: 2,
      queued: 5,
      skipped: 1,
      overflow: 0,
      missing: [track, track, track],
      failed: [1],
    };
    expect(importCardState({ ...job([], 'done'), summary })).toEqual({
      kind: 'done',
      brought: 7,
      missing: 2,
      failedSearches: 1,
    });
  });
});
