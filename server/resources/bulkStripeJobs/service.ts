import { randomUUID } from "node:crypto";
import { RateLimiter } from "../../common/bulkJobs/rateLimiter.ts";
import { runBulkJob } from "../../common/bulkJobs/jobRunner.ts";
import { createJob, getJob, scheduleCleanup, type JobRecord } from "../../common/bulkJobs/jobStore.ts";
import { emitBulkJobEvent } from "../../common/bulkJobs/socket.ts";
import type { RowOutcome } from "../../common/bulkJobs/types.ts";
import { isStripeRateLimitError } from "../../common/stripeClient.ts";
import { getJobDefinition } from "./registry.ts";

const TARGET_PER_MINUTE = 25;
const HARD_CAP_PER_MINUTE = 50;
const CONCURRENCY = 5;
const MAX_RETRIES = 5;
const RATE_TICK_MS = 1_500;

export interface JobSummary {
    id: string;
    jobType: string;
    dryRun: boolean;
    state: JobRecord["state"];
    totals: { pending: number; success: number; failed: number; skipped: number };
    rows: Array<Record<string, string> & { __outcome: RowOutcome | null }>;
}

export function startJob(jobType: string, rows: Record<string, string>[], dryRun: boolean): { jobId: string } {
    const definition = getJobDefinition(jobType);
    if (!definition) {
        throw new Error(`Unknown job type "${jobType}"`);
    }

    if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error("rows must be a non-empty array");
    }

    const missingColumns = definition.requiredColumns.filter((col) => !(col in rows[0]));
    if (missingColumns.length) {
        throw new Error(`CSV is missing required column(s): ${missingColumns.join(", ")}`);
    }

    const jobId = randomUUID();
    const record: JobRecord = {
        id: jobId,
        jobType,
        dryRun,
        rows,
        outcomes: new Map(),
        state: "running",
        rateLimiter: new RateLimiter({ targetPerMinute: TARGET_PER_MINUTE, hardCapPerMinute: HARD_CAP_PER_MINUTE }),
        aborted: false,
        createdAt: new Date().toISOString(),
    };
    createJob(record);

    void runJob(record);

    return { jobId };
}

async function runJob(record: JobRecord): Promise<void> {
    const definition = getJobDefinition(record.jobType);
    if (!definition) return;

    const rateTicker = setInterval(() => {
        emitBulkJobEvent(record.id, "bulkJob:rate", { jobId: record.id, ...record.rateLimiter.getSnapshot() });
    }, RATE_TICK_MS);

    try {
        await runBulkJob({
            rows: record.rows,
            concurrency: CONCURRENCY,
            maxRetries: MAX_RETRIES,
            rateLimiter: record.rateLimiter,
            dryRun: record.dryRun,
            isAborted: () => record.aborted,
            processRow: (row) => definition.processRow(row, { dryRun: record.dryRun }),
            isRateLimitError: isStripeRateLimitError,
            onRow: (outcome) => {
                record.outcomes.set(outcome.index, outcome);
                emitBulkJobEvent(record.id, "bulkJob:row", { jobId: record.id, ...outcome });
            },
        });
        record.state = record.aborted ? "cancelled" : "completed";
    } catch (err) {
        record.state = "failed";
        console.error(`Bulk job ${record.id} (${record.jobType}) failed:`, err);
    } finally {
        record.finishedAt = new Date().toISOString();
        clearInterval(rateTicker);
        emitBulkJobEvent(record.id, "bulkJob:status", { jobId: record.id, state: record.state });
        scheduleCleanup(record.id);
    }
}

export function getJobSummary(jobId: string): JobSummary | null {
    const record = getJob(jobId);
    if (!record) return null;

    let success = 0;
    let failed = 0;
    let skipped = 0;
    for (const outcome of record.outcomes.values()) {
        if (outcome.status === "success") success += 1;
        else if (outcome.status === "failed") failed += 1;
        else if (outcome.status === "skipped") skipped += 1;
    }

    return {
        id: record.id,
        jobType: record.jobType,
        dryRun: record.dryRun,
        state: record.state,
        totals: { pending: record.rows.length - record.outcomes.size, success, failed, skipped },
        rows: record.rows.map((row, index) => ({ ...row, __outcome: record.outcomes.get(index) ?? null })),
    };
}

export function cancelJob(jobId: string): boolean {
    const record = getJob(jobId);
    if (!record || record.state !== "running") return false;
    record.aborted = true;
    return true;
}

export function buildResultsCsv(jobId: string): string | null {
    const summary = getJobSummary(jobId);
    if (!summary) return null;

    const dataColumns = summary.rows.length ? Object.keys(summary.rows[0]).filter((k) => k !== "__outcome") : [];
    const header = [...dataColumns, "status", "message"];
    const lines = [header.map(csvEscape).join(",")];

    for (const row of summary.rows) {
        const values = dataColumns.map((col) => csvEscape(row[col] ?? ""));
        values.push(csvEscape(row.__outcome?.status ?? "pending"));
        values.push(csvEscape(row.__outcome?.message ?? ""));
        lines.push(values.join(","));
    }

    return lines.join("\r\n");
}

function csvEscape(value: string): string {
    if (/[",\r\n]/.test(value)) {
        return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
}
