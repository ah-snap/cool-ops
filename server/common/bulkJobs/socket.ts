import type { Server } from "socket.io";

const ROOM_PREFIX = "bulkJob:";
let io: Server | null = null;

export function configureBulkJobSockets(server: Server): void {
    io = server;

    server.on("connection", (socket) => {
        socket.on("bulkJob:subscribe", (payload: { jobId?: unknown }) => {
            if (!payload || typeof payload.jobId !== "string") return;
            socket.join(`${ROOM_PREFIX}${payload.jobId}`);
        });

        socket.on("bulkJob:unsubscribe", (payload: { jobId?: unknown }) => {
            if (!payload || typeof payload.jobId !== "string") return;
            socket.leave(`${ROOM_PREFIX}${payload.jobId}`);
        });
    });
}

export function emitBulkJobEvent(jobId: string, event: string, payload: unknown): void {
    io?.to(`${ROOM_PREFIX}${jobId}`).emit(event, payload);
}
