import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import * as analytics from "../controllers/analytics.controller";

export const dashboardRouter = Router();
dashboardRouter.use(asyncHandler(requireAuth));
dashboardRouter.get("/", asyncHandler(analytics.dashboard));

export const notificationRouter = Router();
notificationRouter.use(asyncHandler(requireAuth));
notificationRouter.get("/", asyncHandler(analytics.notifications));
notificationRouter.post("/devices", asyncHandler(analytics.registerDevice));
notificationRouter.post("/read-all", asyncHandler(analytics.readAll));
notificationRouter.patch("/:id/read", asyncHandler(analytics.readNotification));

export const analyticsReportRouter = Router();
analyticsReportRouter.use(asyncHandler(requireAuth));
analyticsReportRouter.get("/sales", asyncHandler(analytics.sales));
analyticsReportRouter.get("/quotation-conversion", asyncHandler(analytics.conversion));
analyticsReportRouter.get("/order-fulfillment", asyncHandler(analytics.fulfillment));
analyticsReportRouter.get("/outstanding-payments", asyncHandler(analytics.outstanding));
