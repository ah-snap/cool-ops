import type { BulkJobDefinition } from "../../../common/bulkJobs/types.ts";
import { getStripeClient } from "../../../common/stripeClient.ts";

interface CancelSubscriptionRow {
    "Customer ID"?: string;
    "Subscription ID"?: string;
    "Account Name"?: string;
    [key: string]: string | undefined;
}

export const cancelSubscriptionsJob: BulkJobDefinition<CancelSubscriptionRow> = {
    id: "cancelSubscriptions",
    name: "Bulk Cancel Subscriptions",
    description:
        "Cancels Stripe subscriptions listed in a CSV report (e.g. a churn/dunning export). " +
        "Each subscription is verified against its Stripe customer before being canceled immediately. " +
        'Requires "Customer ID", "Subscription ID", and "Account Name" columns.',
    requiredColumns: ["Customer ID", "Subscription ID", "Account Name"],
    accountLinkColumn: "Account Name",

    async processRow(row, { dryRun }) {
        const subscriptionId = row["Subscription ID"]?.trim();
        const customerId = row["Customer ID"]?.trim();

        if (!subscriptionId) {
            throw new Error("Missing Subscription ID");
        }

        const stripe = await getStripeClient();
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);

        if (customerId && subscription.customer !== customerId) {
            throw new Error(
                `Subscription belongs to customer ${subscription.customer}, expected ${customerId}`
            );
        }

        if (subscription.status === "canceled") {
            return { message: "Already canceled", skipped: true };
        }

        if (dryRun) {
            return { message: `Would cancel subscription (current status=${subscription.status})` };
        }

        const canceled = await stripe.subscriptions.cancel(subscriptionId);
        return { message: `Canceled subscription (was ${subscription.status}, now ${canceled.status})` };
    },
};
