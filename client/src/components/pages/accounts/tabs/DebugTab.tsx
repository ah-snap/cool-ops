import { useEffect, useMemo, useState } from "react";
import { Mapping } from "../../../../types.t";
import { isServerError } from "../../../../actions/apiClient.ts";
import { DebugProxyResponse, runDebugRequest } from "../../../../actions/debugActions.ts";
import {
    buildDebugContext,
    DEBUG_QUERIES,
    DEBUG_SERVICES,
    DebugServiceKey,
    joinUrl,
    toCurl,
} from "./debug/debugQueries.ts";

const STORAGE_KEY = "coolops.debug.baseUrls";
const CUSTOM = "__custom__";

function loadBaseUrls(): Partial<Record<DebugServiceKey, string>> {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    } catch {
        return {};
    }
}

function saveBaseUrls(value: Partial<Record<DebugServiceKey, string>>) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
        // ignore storage failures
    }
}

type RunResult = { response?: DebugProxyResponse; error?: string };

export default function DebugTab({ mapping }: { mapping: Mapping | null }) {
    const [selectedId, setSelectedId] = useState<string>(DEBUG_QUERIES[0]?.id ?? "");
    const [baseUrls, setBaseUrls] = useState<Partial<Record<DebugServiceKey, string>>>(loadBaseUrls);
    const [running, setRunning] = useState(false);
    const [result, setResult] = useState<RunResult | null>(null);
    const [copied, setCopied] = useState<string | null>(null);

    const query = DEBUG_QUERIES.find((q) => q.id === selectedId) ?? DEBUG_QUERIES[0];
    const service = DEBUG_SERVICES[query.service];
    const baseUrl = baseUrls[query.service] ?? service.environments[0].baseUrl;
    const matchingPreset = service.environments.find((env) => env.baseUrl === baseUrl);
    const [customMode, setCustomMode] = useState(!matchingPreset);

    const ctx = useMemo(() => buildDebugContext(mapping), [mapping]);
    const missing = query.requires.filter((key) => ctx[key] === null || ctx[key] === undefined);

    const url = joinUrl(baseUrl, query.path(ctx));
    const headers = query.headers(ctx);
    const body = query.body?.(ctx);

    useEffect(() => {
        setResult(null);
    }, [selectedId, mapping]);

    useEffect(() => {
        setCustomMode(!service.environments.some((env) => env.baseUrl === baseUrl));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query.service]);

    const setBaseUrl = (value: string) => {
        const next = { ...baseUrls, [query.service]: value };
        setBaseUrls(next);
        saveBaseUrls(next);
    };

    const onEnvironmentChange = (value: string) => {
        if (value === CUSTOM) {
            setCustomMode(true);
            return;
        }
        setCustomMode(false);
        setBaseUrl(value);
    };

    const run = async () => {
        setRunning(true);
        setResult(null);
        try {
            const response = await runDebugRequest({ url, method: query.method, headers, body });
            setResult(isServerError(response) ? { error: response.error } : { response });
        } catch (err) {
            setResult({ error: err instanceof Error ? err.message : String(err) });
        } finally {
            setRunning(false);
        }
    };

    const copy = async (label: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(label);
            window.setTimeout(() => setCopied(null), 1500);
        } catch {
            alert("Copy failed");
        }
    };

    const responseText = result?.response
        ? typeof result.response.body === "string"
            ? result.response.body
            : JSON.stringify(result.response.body, null, 2)
        : "";
    const statusOk = result?.response && result.response.status >= 200 && result.response.status < 300;

    return (
        <div className="accountsTabSection debugTab">
            <div className="debugRow">
                <label>
                    Query:
                    <select value={query.id} onChange={(e) => setSelectedId(e.target.value)}>
                        {DEBUG_QUERIES.map((q) => (
                            <option key={q.id} value={q.id}>{q.name}</option>
                        ))}
                    </select>
                </label>
                <label>
                    {service.label}:
                    <select
                        value={customMode ? CUSTOM : baseUrl}
                        onChange={(e) => onEnvironmentChange(e.target.value)}
                    >
                        {service.environments.map((env) => (
                            <option key={env.baseUrl} value={env.baseUrl}>{env.label}</option>
                        ))}
                        <option value={CUSTOM}>Custom…</option>
                    </select>
                </label>
                {customMode && (
                    <input
                        className="debugBaseUrlInput"
                        type="text"
                        value={baseUrl}
                        onChange={(e) => setBaseUrl(e.target.value)}
                        placeholder="https://host/path"
                    />
                )}
            </div>

            {query.description && <p className="debugDescription">{query.description}</p>}

            <pre className="debugRequest">
                <span className="debugMethod">{query.method}</span> {url}
                {"\n"}
                {Object.entries(headers).map(([key, value]) => `${key}: ${value}`).join("\n")}
                {body !== undefined ? `\n\n${JSON.stringify(body, null, 2)}` : ""}
            </pre>

            {missing.length > 0 && (
                <p className="debugWarning">
                    {mapping ? `Missing from this account: ${missing.join(", ")}` : "Look up an account first."}
                </p>
            )}

            <div className="debugRow">
                <button onClick={run} disabled={running || missing.length > 0}>
                    {running ? "Running…" : "Run"}
                </button>
                <button onClick={() => copy("curl", toCurl(query.method, url, headers, body))}>
                    {copied === "curl" ? "Copied!" : "Copy as curl"}
                </button>
                {result?.response && (
                    <button onClick={() => copy("response", responseText)}>
                        {copied === "response" ? "Copied!" : "Copy response"}
                    </button>
                )}
            </div>

            {result?.error && <p className="debugWarning">Request failed: {result.error}</p>}
            {result?.response && (
                <div>
                    <p className={statusOk ? "debugStatusOk" : "debugStatusBad"}>
                        {result.response.status} {result.response.statusText} · {result.response.durationMs} ms
                    </p>
                    <pre className="debugResponse">{responseText}</pre>
                </div>
            )}
        </div>
    );
}
