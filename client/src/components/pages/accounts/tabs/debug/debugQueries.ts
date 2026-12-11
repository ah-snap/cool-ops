import { Mapping } from "../../../../../types.t";

/*
 * Saved "Postman" queries for the Accounts page DEBUG tab.
 *
 * To add a query: add an entry to DEBUG_QUERIES. If it hits a service that isn't
 * in DEBUG_SERVICES yet, add the service there with its environment presets.
 * Requests run through the cool-ops server (POST /api/debug/proxy), which runs in
 * Docker, so "local" presets use host.docker.internal rather than localhost.
 */

export type DebugServiceKey = "MobileExperience";

export type DebugEnvironment = { label: string; baseUrl: string };

export type DebugService = {
    label: string;
    environments: DebugEnvironment[]; // first entry is the default
};

export const DEBUG_SERVICES: Record<DebugServiceKey, DebugService> = {
    MobileExperience: {
        label: "Mobile Experience",
        environments: [
            { label: "Prod", baseUrl: "https://apiz.control4.com/mobile" },
            { label: "Local (port 9011)", baseUrl: "http://host.docker.internal:9011" },
        ],
    },
};

/** Values pulled from the account currently loaded on the page. */
export type DebugContext = {
    userId: number | null;
    accountId: number | null;
    token: string | null;
};

export function buildDebugContext(mapping: Mapping | null): DebugContext {
    const token = (mapping as (Mapping & { auth_token?: string | null }) | null)?.auth_token ?? null;
    return {
        userId: mapping?.userId ?? null,
        accountId: mapping?.accountId ?? null,
        token: token || null,
    };
}

const xBackwardsUser = (ctx: DebugContext) =>
    `{"userId":${ctx.userId},"accountId":${ctx.accountId},"internal":true}`;

export type DebugQuery = {
    id: string;
    name: string;
    description?: string;
    service: DebugServiceKey;
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    /** Path appended to the service base URL. */
    path: (ctx: DebugContext) => string;
    headers: (ctx: DebugContext) => Record<string, string>;
    body?: (ctx: DebugContext) => unknown;
    /** Context values that must be present before the query can run. */
    requires: (keyof DebugContext)[];
};

export const DEBUG_QUERIES: DebugQuery[] = [
    {
        id: "get-available-products",
        name: "Get Available Products",
        description: "Partner subscriptions/products available to this account (v2).",
        service: "MobileExperience",
        method: "GET",
        path: () => "/v2/partners/subscriptions",
        headers: (ctx) => ({
            "X-Backwards-User": xBackwardsUser(ctx),
            "Authorization": ctx.token ?? "",
            "Content-Type": "application/json",
        }),
        requires: ["userId", "accountId", "token"],
    },
];

export function joinUrl(baseUrl: string, path: string): string {
    return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

const shellQuote = (value: string) => `'${value.replace(/'/g, `'\\''`)}'`;

/** Postman-style curl, with host.docker.internal swapped back to localhost so it runs from the host. */
export function toCurl(method: string, url: string, headers: Record<string, string>, body?: unknown): string {
    const hostUrl = url.replace("host.docker.internal", "localhost");
    const lines = [`curl --location${method === "GET" ? "" : ` --request ${method}`} ${shellQuote(hostUrl)}`];
    for (const [key, value] of Object.entries(headers)) {
        lines.push(`--header ${shellQuote(`${key}: ${value}`)}`);
    }
    if (body !== undefined) {
        lines.push(`--data ${shellQuote(typeof body === "string" ? body : JSON.stringify(body, null, 2))}`);
    }
    return lines.join(" \\\n");
}
