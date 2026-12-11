import { Router } from "express";
import * as controller from "./controller.ts";

export const bulkStripeJobsRouter = Router();

bulkStripeJobsRouter.route("/").get(controller.listJobTypes);
bulkStripeJobsRouter.route("/:jobType/descriptor").get(controller.getDescriptor);
bulkStripeJobsRouter.route("/:jobType/run").post(controller.runJob);
bulkStripeJobsRouter.route("/:jobType/:jobId").get(controller.getJobStatus);
bulkStripeJobsRouter.route("/:jobType/:jobId/cancel").post(controller.cancelJob);
bulkStripeJobsRouter.route("/:jobType/:jobId/download").get(controller.downloadJob);
