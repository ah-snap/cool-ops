import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { Link } from "react-router-dom";
import type { RowOutcome } from "../../../hooks/useBulkStripeJob.ts";

interface GridRow {
    id: number;
    [key: string]: string | number;
}

interface BulkJobResultsGridProps {
    rows: Record<string, string>[];
    columns: GridColDef[];
    outcomes: Record<number, RowOutcome>;
    accountLinkColumn?: string;
}

const STATUS_COLORS: Record<string, string> = {
    pending: "#999",
    running: "#1976d2",
    success: "#2e7d32",
    failed: "#c62828",
    skipped: "#ed6c02",
};

export default function BulkJobResultsGrid({ rows, columns, outcomes, accountLinkColumn }: BulkJobResultsGridProps) {
    const gridRows: GridRow[] = rows.map((row, index) => ({ id: index, ...row }));

    const displayColumns: GridColDef[] = accountLinkColumn
        ? columns.map((col) =>
              col.field === accountLinkColumn
                  ? {
                        ...col,
                        renderCell: (params) => {
                            const value = String(params.value ?? "");
                            if (!value) return null;
                            return <Link to={`/accounts/${encodeURIComponent(value)}`}>{value}</Link>;
                        },
                    }
                  : col
          )
        : columns;

    const statusColumn: GridColDef = {
        field: "__status",
        headerName: "Status",
        minWidth: 260,
        flex: 1,
        renderCell: (params) => {
            const outcome = outcomes[params.row.id as number];
            const status = outcome?.status ?? "pending";
            return (
                <span style={{ color: STATUS_COLORS[status] }}>
                    {status}
                    {outcome?.message ? ` — ${outcome.message}` : ""}
                </span>
            );
        },
    };

    return (
        <DataGrid
            rows={gridRows}
            columns={[...displayColumns, statusColumn]}
            autoHeight
            getRowHeight={() => "auto"}
            hideFooter={gridRows.length <= 100}
            sx={{ ".MuiDataGrid-cell": { display: "flex", alignItems: "center", padding: "6px 10px" } }}
        />
    );
}
