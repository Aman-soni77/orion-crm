import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../middleware/rbac";
import * as businessRuleController from "../controllers/businessRule.controller";

const router = Router();

router.use(asyncHandler(requireAuth));
router.get("/", asyncHandler(requirePermission("settings.read")), asyncHandler(businessRuleController.list));
router.patch("/:key", asyncHandler(requirePermission("settings.write")), asyncHandler(businessRuleController.update));

export default router;
