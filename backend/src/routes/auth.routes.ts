import { Router } from "express";
import rateLimit from "express-rate-limit";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import * as authController from "../controllers/auth.controller";

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

const router = Router();

router.post("/login", authLimiter, asyncHandler(authController.login));
router.post("/register", authLimiter, asyncHandler(authController.register));
router.post("/refresh", authLimiter, asyncHandler(authController.refresh));
router.post("/logout", asyncHandler(authController.logout));
router.get("/me", asyncHandler(requireAuth), asyncHandler(authController.me));

export default router;
