import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { GridColDef } from "@mui/x-data-grid";
import PageShell from "../layout/PageShell.tsx";
import CsvDropzone from "./CsvDropzone.tsx";
import RateGauge from "./RateGauge.tsx";
import BulkJobResultsGrid from "./BulkJobResultsGrid.tsx";
import { parseCsvToRecords } from "./csvParse.ts";
import { useBulkStripeJob } from "../../../hooks/useBulkStripeJob.ts";
import * as bulkStripeJobActions from "../../../actions/bulkStripeJobActions.ts";
import { isServerError } from "../../../actions/apiClient.ts";
import "./bulkJobPage.css";

export interface BulkJobPageConfig {
    /** Matches the server-side BulkJobDefinition.id (see server/resources/bulkStripeJobs/registry.ts). */
    jobType: string;
    title: string;
    /** Describes what the job does and the expected CSV, shown above the dropzone. */
    blurb: ReactNode;
    /** Presentational grid columns; `field` must match a CSV header. */
    columns: GridColDef[];
    /** CSV column to render as a link to the account page. */
    accountLinkColumn?: string;
}

export default function BulkJobPage({ jobType, title, blurb, columns, accountLinkColumn }: BulkJobPageConfig) {
    const [requiredColumns, setRequiredColumns] = useState<string[]>([]);
    const [fileName, setFileName] = useState<string | null>(null);
    const [rows, setRows] = useState<Record<string, string>[]>([]);
    const [validationErrors, setValidationErrors] = useState<string[]>([]);
    const { jobId, state, outcomes, rate, error, start, stop } = useBulkStripeJob(jobType);

    useEffect(() => {
        (async () => {
            const result = await bulkStripeJobActions.getDescriptor(jobType);
            if (!isServerError(result)) {
                setRequiredColumns(result.requiredColumns);
            }
        })();
    }, [jobType]);

    const handleFileLoaded = (text: string, name: string) => {
        setFileName(name);
        const { headers, rows: parsedRows } = parseCsvToRecords(text);
        const missing = requiredColumns.filter((col) => !headers.includes(col));
        setValidationErrors(missing.length ? [`Missing required column(s): ${missing.join(", ")}`] : []);
        setRows(parsedRows);
    };

    const isRunning = state === "running";
    const canRun = rows.length > 0 && validationErrors.length === 0 && !isRunning;

    const totals = useMemo(() => {
        const values = Object.values(outcomes);
        return {
            success: values.filter((o) => o.status === "success").length,
            failed: values.filter((o) => o.status === "failed").length,
            skipped: values.filter((o) => o.status === "skipped").length,
            pending: rows.length - values.length,
        };
    }, [outcomes, rows.length]);

    const runJob = async (dryRun: boolean) => {
        await start(rows, dryRun);
    };

    return (
        <PageShell>
            <h1>{title}</h1>
            <div className="bulkJobBlurb">{blurb}</div>

            <CsvDropzone onFileLoaded={handleFileLoaded} disabled={isRunning} />
            {fileName && (
                <p className="bulkJobFileInfo">
                    Loaded: {fileName} ({rows.length} row{rows.length === 1 ? "" : "s"})
                </p>
            )}

            {validationErrors.length > 0 && (
                <div className="bulkJobErrors">
                    {validationErrors.map((err) => (
                        <p key={err}>{err}</p>
                    ))}
                </div>
            )}

            {error && <p className="bulkJobErrors">{error}</p>}

            {rows.length > 0 && validationErrors.length === 0 && (
                <>
                    <div className="bulkJobActions">
                        <button onClick={() => runJob(true)} disabled={!canRun}>
                            Dry Run
                        </button>
                        <button onClick={() => runJob(false)} disabled={!canRun}>
                            Execute
                        </button>
                        {jobId && isRunning && <button onClick={() => stop()}>Stop</button>}
                        {jobId && !isRunning && (
                            <a className="bulkJobDownloadLink" href={bulkStripeJobActions.downloadUrl(jobType, jobId)}>
                                Download Results CSV
                            </a>
                        )}
                    </div>

                    <RateGauge rate={rate} />

                    {jobId && (
                        <p className="bulkJobStatusLine">
                            Status: {state} — success {totals.success}, failed {totals.failed}, skipped{" "}
                            {totals.skipped}, pending {totals.pending}
                        </p>
                    )}

                    <BulkJobResultsGrid
                        rows={rows}
                        columns={columns}
                        outcomes={outcomes}
                        accountLinkColumn={accountLinkColumn}
                    />
                </>
            )}
        </PageShell>
    );
}
