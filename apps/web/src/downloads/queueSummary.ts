import type { DownloadJob, JobStatus } from './types';

export const ACTIVE_STATUSES: readonly JobStatus[] = [
  'queued',
  'downloading',
  'downloaded',
  'saving',
];

export interface QueueSummary {
  /** In queue order. */
  active: DownloadJob[];
  failed: DownloadJob[];
  current: DownloadJob | null;
  /** Finished songs, newest first. */
  recent: DownloadJob[];
}

const finishedTime = (job: DownloadJob) => job.finishedAt ?? job.createdAt;

export function summarizeQueue(jobs: readonly DownloadJob[], recentMax = 3): QueueSummary {
  const active = jobs.filter((j) => ACTIVE_STATUSES.includes(j.status));
  const current =
    active.find((j) => j.status === 'downloading') ??
    active.find((j) => j.status === 'saving') ??
    active[0] ??
    null;
  const recent = jobs
    .filter((j) => j.status === 'done')
    .sort((a, b) => finishedTime(b) - finishedTime(a))
    .slice(0, recentMax);
  return { active, failed: jobs.filter((j) => j.status === 'error'), current, recent };
}
