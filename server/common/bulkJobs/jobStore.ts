import type { RateLimiter } from "./rateLimiter.ts";
import type { JobState, RowOutcome } from "./types.ts";

export interface JobRecord {
    id: string;
    jobType: string;
    dryRun: boolean;
    rows: Record<string, string>[];
    outcomes: Map<number, RowOutcome>;
    state: JobState;
    rateLimiter: RateLimiter;
    aborted: boolean;
    createdAt: string;
    finishedAt?: string;
}

// In-memory only (v1) - job history doesn't need to survive a server restart.
// Finished jobs are purged after TTL so a long-running server doesn't leak
// memory across many job runs.
const jobs = new Map<string, JobRecord>();
const TTL_MS = 60 * 60 * 1000;

export function createJob(record: JobRecord): void {
    jobs.set(record.id, record);
}

export function getJob(jobId: string): JobRecord | undefined {
    return jobs.get(jobId);
}

export function scheduleCleanup(jobId: string): void {
    const timer = setTimeout(() => jobs.delete(jobId), TTL_MS);
    timer.unref?.();
}
