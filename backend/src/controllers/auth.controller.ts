import { Request, Response } from "express";
import { z } from "zod";
import * as authService from "../services/auth.service";
import { AppError } from "../utils/AppError";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().min(6).optional(),
  companyName: z.string().min(2),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(20),
});

function meta(req: Request) {
  return {
    userAgent: req.headers["user-agent"],
    ipAddress: req.ip,
  };
}

export async function login(req: Request, res: Response) {
  const body = loginSchema.parse(req.body);
  const session = await authService.login(body.email, body.password, meta(req));
  res.json(session);
}

export async function register(req: Request, res: Response) {
  const body = registerSchema.parse(req.body);
  const session = await authService.registerCustomer(body, meta(req));
  res.status(201).json(session);
}

export async function refresh(req: Request, res: Response) {
  const body = refreshSchema.parse(req.body);
  const session = await authService.refreshSession(body.refreshToken, meta(req));
  res.json(session);
}

export async function logout(req: Request, res: Response) {
  const body = refreshSchema.parse(req.body);
  await authService.logout(body.refreshToken);
  res.status(204).send();
}

export async function me(req: Request, res: Response) {
  if (!req.user) throw new AppError(401, "Authentication required");
  const user = await authService.getCurrentUser(req.user.id);
  res.json(user);
}
