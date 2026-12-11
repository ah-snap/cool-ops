import type { BulkJobDefinition } from "../../common/bulkJobs/types.ts";
import { cancelSubscriptionsJob } from "./definitions/cancelSubscriptions.ts";

// To add a new bulk Stripe job:
//   1. Create server/resources/bulkStripeJobs/definitions/<jobName>.ts implementing BulkJobDefinition.
//   2. Register it below.
//   3. Add a thin client page using <BulkJobPage jobType="<jobName>" .../>.
const definitions: BulkJobDefinition<any>[] = [cancelSubscriptionsJob];

const byId = new Map(definitions.map((def) => [def.id, def]));

export function getJobDefinition(jobType: string): BulkJobDefinition<any> | undefined {
    return byId.get(jobType);
}

export function listJobDefinitions(): BulkJobDefinition<any>[] {
    return definitions;
}
