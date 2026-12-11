import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../middleware/rbac";
import * as leadController from "../controllers/lead.controller";

const router = Router();

router.use(asyncHandler(requireAuth));
router.get("/", asyncHandler(requirePermission("leads.read")), asyncHandler(leadController.list));
router.post("/", asyncHandler(requirePermission("leads.write")), asyncHandler(leadController.create));
router.get("/:id", asyncHandler(requirePermission("leads.read")), asyncHandler(leadController.get));
router.patch("/:id", asyncHandler(requirePermission("leads.write")), asyncHandler(leadController.update));
router.post("/:id/assign", asyncHandler(requirePermission("leads.write")), asyncHandler(leadController.assign));

export default router;
