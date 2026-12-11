import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { optionalAuth, requireAuth } from "../middleware/auth";
import { requirePermission } from "../middleware/rbac";
import * as enquiryController from "../controllers/enquiry.controller";
import * as leadController from "../controllers/lead.controller";

const router = Router();

router.post("/", asyncHandler(optionalAuth), asyncHandler(enquiryController.create));
router.get("/", asyncHandler(requireAuth), asyncHandler(requirePermission("enquiries.read")), asyncHandler(enquiryController.list));
router.get(
  "/:id",
  asyncHandler(requireAuth),
  asyncHandler(requirePermission("enquiries.read")),
  asyncHandler(enquiryController.get),
);
router.post(
  "/:id/convert",
  asyncHandler(requireAuth),
  asyncHandler(requirePermission("leads.write")),
  asyncHandler(leadController.convert),
);

export default router;
