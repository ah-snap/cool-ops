import { apiUrl } from "../config.ts";
import { parseApiResponse } from "./apiClient.ts";
import type { ServerError } from "../types.t";

export interface JobDescriptor {
    id: string;
    name: string;
    description: string;
    requiredColumns: string[];
    accountLinkColumn?: string;
}

export interface StartJobResult {
    jobId: string;
}

export async function getDescriptor(jobType: string): Promise<JobDescriptor | ServerError> {
    const response = await fetch(apiUrl(`/bulkStripeJobs/${jobType}/descriptor`));
    return parseApiResponse<JobDescriptor>(response);
}

export async function runJob(
    jobType: string,
    rows: Record<string, string>[],
    dryRun: boolean
): Promise<StartJobResult | ServerError> {
    const response = await fetch(apiUrl(`/bulkStripeJobs/${jobType}/run`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows, dryRun }),
    });
    return parseApiResponse<StartJobResult>(response);
}

export async function cancelJob(jobType: string, jobId: string): Promise<{ ok: true } | ServerError> {
    const response = await fetch(apiUrl(`/bulkStripeJobs/${jobType}/${jobId}/cancel`), { method: "POST" });
    return parseApiResponse<{ ok: true }>(response);
}

export function downloadUrl(jobType: string, jobId: string): string {
    return apiUrl(`/bulkStripeJobs/${jobType}/${jobId}/download`);
}
