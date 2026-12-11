import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { SOCKET_BASE_URL } from "../config.ts";
import * as bulkStripeJobActions from "../actions/bulkStripeJobActions.ts";
import { isServerError } from "../actions/apiClient.ts";

export type RowStatus = "pending" | "running" | "success" | "failed" | "skipped";

export interface RowOutcome {
    index: number;
    status: RowStatus;
    message: string;
    dryRun: boolean;
}

export interface RateSnapshot {
    currentPerMinute: number;
    targetPerMinute: number;
    hardCapPerMinute: number;
}

export type JobState = "idle" | "running" | "completed" | "cancelled" | "failed";

export function useBulkStripeJob(jobType: string) {
    const [jobId, setJobId] = useState<string | null>(null);
    const [state, setState] = useState<JobState>("idle");
    const [outcomes, setOutcomes] = useState<Record<number, RowOutcome>>({});
    const [rate, setRate] = useState<RateSnapshot | null>(null);
    const [error, setError] = useState<string | null>(null);
    const socketRef = useRef<Socket | null>(null);

    useEffect(() => {
        const socket = io(SOCKET_BASE_URL, { transports: ["websocket"] });
        socketRef.current = socket;

        socket.on("connect_error", (err: Error) => {
            setError(err.message || "Socket connection failed.");
        });

        socket.on("bulkJob:row", (payload: RowOutcome & { jobId: string }) => {
            setOutcomes((current) => ({ ...current, [payload.index]: payload }));
        });

        socket.on("bulkJob:rate", (payload: RateSnapshot & { jobId: string }) => {
            setRate(payload);
        });

        socket.on("bulkJob:status", (payload: { jobId: string; state: JobState }) => {
            setState(payload.state);
        });

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (!jobId) return;
        const socket = socketRef.current;
        if (!socket) return;

        socket.emit("bulkJob:subscribe", { jobId });
        return () => {
            socket.emit("bulkJob:unsubscribe", { jobId });
        };
    }, [jobId]);

    const start = useCallback(
        async (rows: Record<string, string>[], dryRun: boolean): Promise<string> => {
            setError(null);
            setOutcomes({});
            setRate(null);
            setState("running");

            const result = await bulkStripeJobActions.runJob(jobType, rows, dryRun);
            if (isServerError(result)) {
                setState("failed");
                setError(result.error);
                throw new Error(result.error);
            }

            setJobId(result.jobId);
            return result.jobId;
        },
        [jobType]
    );

    const stop = useCallback(async () => {
        if (!jobId) return;
        await bulkStripeJobActions.cancelJob(jobType, jobId);
    }, [jobType, jobId]);

    return { jobId, state, outcomes, rate, error, start, stop };
}
