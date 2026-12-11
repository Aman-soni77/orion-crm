import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../middleware/rbac";
import * as quotationController from "../controllers/quotation.controller";

const router = Router();

router.use(asyncHandler(requireAuth));
router.get("/", asyncHandler(requirePermission("quotations.read")), asyncHandler(quotationController.list));
router.post("/", asyncHandler(requirePermission("quotations.write")), asyncHandler(quotationController.create));
router.get(
  "/pending-approvals",
  asyncHandler(requirePermission("quotations.approve")),
  asyncHandler(quotationController.pending),
);
router.get(
  "/price-suggestions",
  asyncHandler(requirePermission("quotations.write")),
  asyncHandler(quotationController.priceSuggestions),
);
router.get(
  "/approval-rule",
  asyncHandler(requirePermission("quotations.read")),
  asyncHandler(quotationController.approvalRule),
);
router.get("/:id", asyncHandler(requirePermission("quotations.read")), asyncHandler(quotationController.get));
router.patch("/:id", asyncHandler(requirePermission("quotations.write")), asyncHandler(quotationController.update));
router.post(
  "/:id/submit-approval",
  asyncHandler(requirePermission("quotations.write")),
  asyncHandler(quotationController.submitApproval),
);
router.post(
  "/:id/approve",
  asyncHandler(requirePermission("quotations.approve")),
  asyncHandler(quotationController.approve),
);
router.post(
  "/:id/reject-approval",
  asyncHandler(requirePermission("quotations.approve")),
  asyncHandler(quotationController.rejectApproval),
);
router.post("/:id/send", asyncHandler(requirePermission("quotations.write")), asyncHandler(quotationController.send));
router.post(
  "/:id/counter-offers",
  asyncHandler(requirePermission("quotations.read")),
  asyncHandler(quotationController.counterOffer),
);
router.post(
  "/:id/mark-approved",
  asyncHandler(requirePermission("quotations.write")),
  asyncHandler(quotationController.markApproved),
);
router.post("/:id/accept", asyncHandler(requirePermission("quotations.read")), asyncHandler(quotationController.accept));
router.post("/:id/reject", asyncHandler(requirePermission("quotations.read")), asyncHandler(quotationController.reject));
router.post("/:id/pdf", asyncHandler(requirePermission("quotations.read")), asyncHandler(quotationController.pdf));

export default router;
