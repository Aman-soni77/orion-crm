import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { requirePermission, requireRoles } from "../middleware/rbac";
import * as visitController from "../controllers/visit.controller";

export const visitRouter = Router();
visitRouter.use(asyncHandler(requireAuth));
visitRouter.get("/", asyncHandler(requirePermission("visits.read")), asyncHandler(visitController.list));
visitRouter.post("/", asyncHandler(requirePermission("visits.write")), asyncHandler(visitController.create));
visitRouter.post("/check-in", asyncHandler(requirePermission("visits.write")), asyncHandler(visitController.checkIn));
visitRouter.get("/:id", asyncHandler(requirePermission("visits.read")), asyncHandler(visitController.get));
visitRouter.post("/:id/check-in", asyncHandler(requirePermission("visits.write")), asyncHandler(async (req, res) => {
  req.body = { ...req.body, visitId: Array.isArray(req.params.id) ? req.params.id[0] : req.params.id };
  await visitController.checkIn(req, res);
}));
visitRouter.post("/:id/check-out", asyncHandler(requirePermission("visits.write")), asyncHandler(visitController.checkOut));
visitRouter.patch("/:id/report", asyncHandler(requirePermission("visits.write")), asyncHandler(visitController.report));

export const followUpRouter = Router();
followUpRouter.use(asyncHandler(requireAuth));
followUpRouter.get("/", asyncHandler(requirePermission("visits.read")), asyncHandler(visitController.listFollowUps));
followUpRouter.post("/", asyncHandler(requirePermission("visits.write")), asyncHandler(visitController.createFollowUp));
followUpRouter.patch(
  "/:id/complete",
  asyncHandler(requirePermission("visits.write")),
  asyncHandler(visitController.completeFollowUp),
);

export const directoryRouter = Router();
directoryRouter.use(asyncHandler(requireAuth));
directoryRouter.get("/salespeople", asyncHandler(requirePermission("leads.read")), asyncHandler(visitController.salespeople));
directoryRouter.get("/territories", asyncHandler(requirePermission("territories.read")), asyncHandler(visitController.territories));

export const reportRouter = Router();
reportRouter.use(asyncHandler(requireAuth));
reportRouter.get(
  "/sales-performance",
  requireRoles("SUPER_ADMIN", "DIRECTOR_MANAGEMENT", "SALES_HEAD", "REGIONAL_SALES_MANAGER"),
  asyncHandler(visitController.performance),
);
