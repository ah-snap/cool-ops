import { Router } from "express";
import * as controller from "./controller.js";

export const debugRouter = Router();

debugRouter.route("/proxy").post(controller.proxy);
