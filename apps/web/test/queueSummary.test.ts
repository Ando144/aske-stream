import { describe, expect, it } from 'vitest';
import { ACTIVE_STATUSES, summarizeQueue } from '../src/downloads/queueSummary';
import type { DownloadJob, JobStatus } from '../src/downloads/types';

const job = (id: string, status: JobStatus, finishedAt?: number, createdAt = 0): DownloadJob => ({
  id,
  videoId: id,
  title: id,
  author: '',
  thumbnail: '',
  status,
  progress: 0,
  keepOffline: false,
  createdAt,
  ...(finishedAt === undefined ? {} : { finishedAt }),
});
const ids = (jobs: DownloadJob[]) => jobs.map((j) => j.id);

describe('summarizeQueue', () => {
  it('separates active jobs, in queue order, from failed ones', () => {
    const jobs = [
      job('a', 'saving'),
      job('b', 'error'),
      job('c', 'queued'),
      job('d', 'canceled'),
      job('e', 'downloaded'),
      job('f', 'skipped'),
      job('g', 'downloading'),
    ];
    const summary = summarizeQueue(jobs);
    expect(ids(summary.active)).toEqual(['a', 'c', 'e', 'g']);
    expect(ids(summary.failed)).toEqual(['b']);
    expect(summary.recent).toEqual([]);
    expect(ACTIVE_STATUSES).toEqual(['queued', 'downloading', 'downloaded', 'saving']);
  });

  it('prefers the downloading job as current, then the saving one, then the first active', () => {
    const queued = job('q', 'queued');
    const saving = job('s', 'saving');
    const downloading = job('d', 'downloading');
    expect(summarizeQueue([queued, saving, downloading]).current).toBe(downloading);
    expect(summarizeQueue([queued, saving]).current).toBe(saving);
    expect(summarizeQueue([job('x', 'error'), queued]).current).toBe(queued);
    expect(summarizeQueue([]).current).toBeNull();
  });

  it('lists the newest finished jobs first, three at most', () => {
    const jobs = [
      job('a', 'done', 10),
      job('b', 'done', 40),
      job('c', 'done', undefined, 30),
      job('d', 'done', 20),
    ];
    expect(ids(summarizeQueue(jobs).recent)).toEqual(['b', 'c', 'd']);
    expect(ids(summarizeQueue(jobs, 1).recent)).toEqual(['b']);
  });
});
