import { Router } from "express";
import multer from "multer";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../middleware/rbac";
import * as orderController from "../controllers/order.controller";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export const orderRouter = Router();
orderRouter.use(asyncHandler(requireAuth));
orderRouter.get("/", asyncHandler(requirePermission("orders.read")), asyncHandler(orderController.list));
orderRouter.get("/pipeline", asyncHandler(requirePermission("orders.read")), asyncHandler(orderController.pipeline));
orderRouter.post(
  "/from-quotation/:quotationId",
  asyncHandler(requirePermission("orders.read")),
  asyncHandler(orderController.convert),
);
orderRouter.get("/:id", asyncHandler(requirePermission("orders.read")), asyncHandler(orderController.get));
orderRouter.post(
  "/:id/po",
  asyncHandler(requirePermission("orders.read")),
  upload.single("file"),
  asyncHandler(orderController.recordPo),
);
orderRouter.post(
  "/:id/verify-po",
  asyncHandler(requirePermission("orders.verify_po")),
  asyncHandler(orderController.verifyPo),
);
orderRouter.post("/:id/confirm", asyncHandler(requirePermission("orders.read")), asyncHandler(orderController.confirm));
orderRouter.post(
  "/:id/ready-to-dispatch",
  asyncHandler(requirePermission("orders.write")),
  asyncHandler(orderController.ready),
);
orderRouter.post("/:id/dispatch", asyncHandler(requirePermission("orders.write")), asyncHandler(orderController.dispatch));
orderRouter.patch(
  "/:id/delivery",
  asyncHandler(requirePermission("orders.write")),
  asyncHandler(orderController.delivery),
);
orderRouter.post(
  "/:id/invoice",
  asyncHandler(requirePermission("invoices.read")),
  asyncHandler(orderController.createInvoice),
);

export const inventoryRouter = Router();
inventoryRouter.use(asyncHandler(requireAuth));
inventoryRouter.get("/", asyncHandler(requirePermission("orders.read")), asyncHandler(orderController.inventory));
inventoryRouter.patch(
  "/:productId",
  asyncHandler(requirePermission("orders.write")),
  asyncHandler(orderController.updateInventory),
);

export const productionRouter = Router();
productionRouter.use(asyncHandler(requireAuth));
productionRouter.get("/", asyncHandler(requirePermission("orders.read")), asyncHandler(orderController.jobs));
productionRouter.patch("/:id", asyncHandler(requirePermission("orders.write")), asyncHandler(orderController.updateJob));

export const invoiceRouter = Router();
invoiceRouter.use(asyncHandler(requireAuth));
invoiceRouter.get("/", asyncHandler(requirePermission("invoices.read")), asyncHandler(orderController.invoices));
invoiceRouter.get("/outstanding", asyncHandler(requirePermission("invoices.read")), asyncHandler(orderController.outstanding));
invoiceRouter.get("/:id", asyncHandler(requirePermission("invoices.read")), asyncHandler(orderController.invoice));
invoiceRouter.post("/:id/pdf", asyncHandler(requirePermission("invoices.read")), asyncHandler(orderController.invoicePdf));
invoiceRouter.post(
  "/:id/payments",
  asyncHandler(requirePermission("invoices.read")),
  asyncHandler(orderController.payment),
);
