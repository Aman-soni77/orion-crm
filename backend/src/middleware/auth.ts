import { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { verifyAccessToken } from "../lib/jwt";
import { AppError } from "../utils/AppError";

async function attachUser(req: Request, token: string): Promise<void> {
  const payload = verifyAccessToken(token);
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || !user.isActive) {
    throw new AppError(401, "Account is inactive or no longer exists");
  }
  req.user = {
    id: user.id,
    email: user.email,
    role: user.role,
    customerId: user.customerId,
  };
}

function bearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length).trim() || null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = bearerToken(req);
    if (!token) {
      throw new AppError(401, "Authentication required");
    }
    await attachUser(req, token);
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError(401, "Invalid or expired access token"));
  }
}

/** Attaches the user when a valid token is present and continues as a guest otherwise. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = bearerToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    await attachUser(req, token);
    next();
  } catch {
    next(new AppError(401, "Invalid or expired access token"));
  }
}
