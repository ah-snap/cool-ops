import type { GridColDef } from "@mui/x-data-grid";
import BulkJobPage from "../../common/bulkJobs/BulkJobPage.tsx";

const columns: GridColDef[] = [
    { field: "Account Name", headerName: "Account", minWidth: 200, flex: 1 },
    { field: "Customer ID", headerName: "Customer ID", width: 160 },
    { field: "Subscription ID", headerName: "Subscription ID", width: 200 },
    { field: "Country", headerName: "Country", width: 90 },
    { field: "Currency", headerName: "Currency", width: 90 },
    { field: "Amount", headerName: "Amount", width: 100 },
    { field: "current_period_end", headerName: "Period End", width: 140 },
    { field: "Connect_Tier", headerName: "Tier", width: 120 },
];

export default function BulkCancelSubscriptionsPage() {
    return (
        <BulkJobPage
            jobType="cancelSubscriptions"
            title="Bulk Cancel Subscriptions"
            blurb={
                <p>
                    Cancels Stripe subscriptions for accounts identified in a report (e.g. a churn/dunning
                    export). Expects a CSV with at least <code>Customer ID</code>, <code>Subscription ID</code>,
                    and <code>Account Name</code> columns. Each subscription is verified against its Stripe
                    customer before being canceled immediately - run a Dry Run first to preview the outcome
                    for every row before executing.
                </p>
            }
            columns={columns}
            accountLinkColumn="Account Name"
        />
    );
}
