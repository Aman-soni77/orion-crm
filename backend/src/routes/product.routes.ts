import { Router } from "express";
import multer from "multer";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../middleware/rbac";
import * as productController from "../controllers/product.controller";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export const publicProductRouter = Router();

publicProductRouter.get("/", asyncHandler(productController.listPublic));
publicProductRouter.get("/filters", asyncHandler(productController.filters));
publicProductRouter.get("/categories", asyncHandler(productController.categories));
publicProductRouter.get("/:id", asyncHandler(productController.getPublic));

export const adminProductRouter = Router();

adminProductRouter.use(asyncHandler(requireAuth));
adminProductRouter.get("/", asyncHandler(requirePermission("products.read")), asyncHandler(productController.listAdmin));
adminProductRouter.post(
  "/categories",
  asyncHandler(requirePermission("products.write")),
  asyncHandler(productController.createCategory),
);
adminProductRouter.get("/:id", asyncHandler(requirePermission("products.read")), asyncHandler(productController.getAdmin));
adminProductRouter.post("/", asyncHandler(requirePermission("products.write")), asyncHandler(productController.create));
adminProductRouter.patch("/:id", asyncHandler(requirePermission("products.write")), asyncHandler(productController.update));
adminProductRouter.delete("/:id", asyncHandler(requirePermission("products.write")), asyncHandler(productController.remove));
adminProductRouter.post(
  "/:id/images",
  asyncHandler(requirePermission("products.write")),
  upload.single("file"),
  asyncHandler(productController.uploadImage),
);
adminProductRouter.post(
  "/:id/datasheets",
  asyncHandler(requirePermission("products.write")),
  upload.single("file"),
  asyncHandler(productController.uploadDatasheet),
);
