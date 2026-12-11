import type { RateLimiter } from "./rateLimiter.ts";
import type { RowOutcome } from "./types.ts";

interface RowTask<TRow> {
    row: TRow;
    index: number;
    attempts: number;
}

export interface RunBulkJobOptions<TRow> {
    rows: TRow[];
    concurrency: number;
    maxRetries: number;
    rateLimiter: RateLimiter;
    dryRun: boolean;
    /** Returns true once the job should stop pulling new work (already-started rows still finish). */
    isAborted: () => boolean;
    processRow: (row: TRow, opts: { dryRun: boolean }) => Promise<{ message: string; skipped?: boolean }>;
    isRateLimitError: (err: unknown) => boolean;
    onRow: (outcome: RowOutcome) => void;
}

// Runs `rows` through `processRow` using `concurrency` workers, pacing every
// Stripe-bound call through `rateLimiter`. I/O-bound work (waiting on Stripe)
// is what the concurrency is for - no literal OS threads needed. Rows that
// fail with a rate-limit error are requeued (up to maxRetries) and trigger a
// rate-limiter backoff instead of being marked failed outright.
export async function runBulkJob<TRow>(opts: RunBulkJobOptions<TRow>): Promise<void> {
    const { rows, concurrency, maxRetries, rateLimiter, dryRun, isAborted, processRow, isRateLimitError, onRow } = opts;

    const queue: RowTask<TRow>[] = rows.map((row, index) => ({ row, index, attempts: 0 }));

    async function worker(): Promise<void> {
        while (true) {
            if (isAborted()) return;

            const task = queue.shift();
            if (!task) return;

            onRow({ index: task.index, status: "running", message: "", dryRun });

            await rateLimiter.acquire();

            try {
                const result = await processRow(task.row, { dryRun });
                onRow({
                    index: task.index,
                    status: result.skipped ? "skipped" : "success",
                    message: result.message,
                    dryRun,
                });
            } catch (err) {
                if (isRateLimitError(err) && task.attempts < maxRetries) {
                    rateLimiter.reportRateLimited();
                    task.attempts += 1;
                    onRow({
                        index: task.index,
                        status: "pending",
                        message: `Rate limited by Stripe, retrying (attempt ${task.attempts}/${maxRetries})...`,
                        dryRun,
                    });
                    queue.push(task);
                    continue;
                }

                onRow({
                    index: task.index,
                    status: "failed",
                    message: err instanceof Error ? err.message : String(err),
                    dryRun,
                });
            }
        }
    }

    const workerCount = Math.max(1, Math.min(concurrency, rows.length || 1));
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
}
