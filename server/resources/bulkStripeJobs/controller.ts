import type { Request, Response } from "express";
import { sendApiError } from "../../common/apiResponses.ts";
import * as service from "./service.ts";
import { getJobDefinition, listJobDefinitions } from "./registry.ts";

export function listJobTypes(_req: Request, res: Response) {
    const descriptors = listJobDefinitions().map((def) => ({
        id: def.id,
        name: def.name,
        description: def.description,
        requiredColumns: def.requiredColumns,
        accountLinkColumn: def.accountLinkColumn,
    }));
    res.send(descriptors);
}

export function getDescriptor(req: Request<{ jobType: string }>, res: Response) {
    const definition = getJobDefinition(req.params.jobType);
    if (!definition) {
        res.status(404).send({ error: `Unknown job type "${req.params.jobType}"` });
        return;
    }
    res.send({
        id: definition.id,
        name: definition.name,
        description: definition.description,
        requiredColumns: definition.requiredColumns,
        accountLinkColumn: definition.accountLinkColumn,
    });
}

export function runJob(
    req: Request<{ jobType: string }, unknown, { rows?: Record<string, string>[]; dryRun?: boolean }>,
    res: Response
) {
    try {
        const { rows, dryRun } = req.body;
        const result = service.startJob(req.params.jobType, rows ?? [], Boolean(dryRun));
        res.status(202).send(result);
    } catch (err) {
        sendApiError(res, err, 400);
    }
}

export function getJobStatus(req: Request<{ jobType: string; jobId: string }>, res: Response) {
    const summary = service.getJobSummary(req.params.jobId);
    if (!summary || summary.jobType !== req.params.jobType) {
        res.status(404).send({ error: "Job not found" });
        return;
    }
    res.send(summary);
}

export function cancelJob(req: Request<{ jobType: string; jobId: string }>, res: Response) {
    const cancelled = service.cancelJob(req.params.jobId);
    if (!cancelled) {
        res.status(404).send({ error: "Job not found or not running" });
        return;
    }
    res.status(202).send({ ok: true });
}

export function downloadJob(req: Request<{ jobType: string; jobId: string }>, res: Response) {
    const csv = service.buildResultsCsv(req.params.jobId);
    if (csv === null) {
        res.status(404).send({ error: "Job not found" });
        return;
    }
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${req.params.jobId}-results.csv"`);
    res.send(csv);
}
