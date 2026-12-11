import type { ServerError } from "../types.t";
import { parseApiResponse } from "./apiClient.ts";
import { apiUrl } from "../config.ts";

export type DebugProxyRequest = {
    url: string;
    method: string;
    headers: Record<string, string>;
    body?: unknown;
};

export type DebugProxyResponse = {
    status: number;
    statusText: string;
    durationMs: number;
    headers: Record<string, string>;
    body: unknown;
};

/** Sends a request through the cool-ops server so the browser isn't blocked by CORS. */
export async function runDebugRequest(request: DebugProxyRequest): Promise<DebugProxyResponse | ServerError> {
    const response = await fetch(apiUrl("/debug/proxy"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
    });
    return await parseApiResponse<DebugProxyResponse>(response);
}
