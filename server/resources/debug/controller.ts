import type { Request, Response } from "express";
import { sendApiError } from "../../common/apiResponses.js";

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

type ProxyRequestBody = {
    url?: unknown;
    method?: unknown;
    headers?: unknown;
    body?: unknown;
};

/**
 * Forwards a debug request (built on the Accounts page DEBUG tab) to a Control4 service.
 * Runs server-side so the browser isn't blocked by CORS on apiz.control4.com.
 * Inside Docker, "local" targets should use host.docker.internal instead of localhost.
 */
export async function proxy(req: Request<{}, {}, ProxyRequestBody>, res: Response) {
    try {
        const { url, method = "GET", headers = {}, body } = req.body ?? {};

        if (typeof url !== "string") {
            res.status(400).send({ error: "url is required" });
            return;
        }
        const target = new URL(url);
        if (target.protocol !== "http:" && target.protocol !== "https:") {
            res.status(400).send({ error: `Unsupported protocol: ${target.protocol}` });
            return;
        }

        const upperMethod = String(method).toUpperCase();
        if (!ALLOWED_METHODS.has(upperMethod)) {
            res.status(400).send({ error: `Unsupported method: ${upperMethod}` });
            return;
        }

        const outgoingHeaders: Record<string, string> = {};
        if (headers && typeof headers === "object") {
            for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
                if (value !== undefined && value !== null) outgoingHeaders[key] = String(value);
            }
        }

        const started = Date.now();
        const upstream = await fetch(target, {
            method: upperMethod,
            headers: outgoingHeaders,
            body: body === undefined || body === null || upperMethod === "GET"
                ? undefined
                : typeof body === "string" ? body : JSON.stringify(body),
        });
        const durationMs = Date.now() - started;

        const text = await upstream.text();
        let parsed: unknown = text;
        try {
            parsed = text ? JSON.parse(text) : null;
        } catch {
            // leave as text
        }

        // Always 200 to the client: the upstream status is reported in the payload,
        // so a 4xx/5xx from the target is shown rather than treated as a cool-ops error.
        res.send({
            status: upstream.status,
            statusText: upstream.statusText,
            durationMs,
            headers: Object.fromEntries(upstream.headers.entries()),
            body: parsed,
        });
    } catch (err) {
        sendApiError(res, err, 502);
    }
}
