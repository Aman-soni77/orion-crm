import { NextFunction, Request, Response } from "express";
import { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";

export function requireRoles(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "Authentication required"));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, "You do not have permission to perform this action"));
      return;
    }
    next();
  };
}

export function requirePermission(...codes: string[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        next(new AppError(401, "Authentication required"));
        return;
      }
      if (req.user.role === "SUPER_ADMIN") {
        next();
        return;
      }
      const granted = await prisma.rolePermission.findFirst({
        where: {
          role: req.user.role,
          permission: { code: { in: codes } },
        },
      });
      if (!granted) {
        next(new AppError(403, "You do not have permission to perform this action"));
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
