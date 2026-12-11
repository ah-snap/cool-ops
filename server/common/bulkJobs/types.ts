// Shared types for the generic "bulk Stripe job" framework. A new job type
// (e.g. cancel subscriptions, backfill tax rates) only needs to implement
// `BulkJobDefinition` and register it in `resources/bulkStripeJobs/registry.ts`
// - the CSV upload, validation, rate limiting, concurrency, sockets, and
// results grid/download are all shared.

export type RowStatus = "pending" | "running" | "success" | "failed" | "skipped";

export interface RowOutcome {
    index: number;
    status: RowStatus;
    message: string;
    dryRun: boolean;
}

export interface BulkJobDefinition<TRow extends Record<string, string | undefined> = Record<string, string>> {
    /** URL-safe identifier, e.g. "cancelSubscriptions". Matches the client's `jobType`. */
    id: string;
    name: string;
    /** Shown on the page as a blurb describing what the job does and the expected CSV. */
    description: string;
    /** CSV column headers that must be present for this job to run. */
    requiredColumns: string[];
    /** Which CSV column (if any) identifies the account, for linking to the account page. */
    accountLinkColumn?: string;
    /**
     * Process a single row. Throw to mark the row failed (the message becomes
     * the row's error). Returning normally marks the row a success.
     */
    processRow(row: TRow, opts: { dryRun: boolean }): Promise<{ message: string; skipped?: boolean }>;
}

export interface JobEvent {
    type: "row" | "rate" | "status";
}

export interface RateSnapshot {
    currentPerMinute: number;
    targetPerMinute: number;
    hardCapPerMinute: number;
}

export type JobState = "running" | "completed" | "cancelled" | "failed";
