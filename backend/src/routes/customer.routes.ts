import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../middleware/rbac";
import * as customerController from "../controllers/customer.controller";

const router = Router();

router.use(asyncHandler(requireAuth));
router.get("/", asyncHandler(requirePermission("customers.read")), asyncHandler(customerController.list));
router.post("/", asyncHandler(requirePermission("customers.write")), asyncHandler(customerController.create));
router.get("/:id/history", asyncHandler(requirePermission("customers.read")), asyncHandler(customerController.history));
router.get("/:id", asyncHandler(requirePermission("customers.read")), asyncHandler(customerController.get));
router.patch("/:id", asyncHandler(requirePermission("customers.write")), asyncHandler(customerController.update));
router.delete("/:id", asyncHandler(requirePermission("customers.write")), asyncHandler(customerController.remove));

export default router;
