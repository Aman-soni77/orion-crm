import { Router } from "express";
import authRoutes from "./auth.routes";
import enquiryRoutes from "./enquiry.routes";
import businessRuleRoutes from "./businessRule.routes";
import { adminProductRouter, publicProductRouter } from "./product.routes";
import customerRoutes from "./customer.routes";
import quotationRoutes from "./quotation.routes";
import { inventoryRouter, invoiceRouter, orderRouter, productionRouter } from "./order.routes";
import leadRoutes from "./lead.routes";
import { directoryRouter, followUpRouter, reportRouter, visitRouter } from "./visit.routes";
import { analyticsReportRouter, dashboardRouter, notificationRouter } from "./analytics.routes";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "orion-api" });
});

router.use("/auth", authRoutes);
router.use("/products", publicProductRouter);
router.use("/admin/products", adminProductRouter);
router.use("/enquiries", enquiryRoutes);
router.use("/admin/business-rules", businessRuleRoutes);
router.use("/customers", customerRoutes);
router.use("/quotations", quotationRoutes);
router.use("/orders", orderRouter);
router.use("/inventory", inventoryRouter);
router.use("/production-jobs", productionRouter);
router.use("/invoices", invoiceRouter);
router.use("/leads", leadRoutes);
router.use("/visits", visitRouter);
router.use("/follow-ups", followUpRouter);
router.use("/directory", directoryRouter);
router.use("/reports", reportRouter);
router.use("/reports", analyticsReportRouter);
router.use("/dashboard", dashboardRouter);
router.use("/notifications", notificationRouter);

export default router;
