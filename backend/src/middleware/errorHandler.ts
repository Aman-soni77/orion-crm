import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError";
import { isProduction } from "../config/env";

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: "Route not found" });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      details: err.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message, details: err.details });
    return;
  }

  const message = err instanceof Error ? err.message : "Unexpected error";
  if (message.includes("append-only")) {
    res.status(409).json({ error: message });
    return;
  }

  console.error(err);
  res.status(500).json({
    error: "Internal server error",
    ...(isProduction ? {} : { details: message }),
  });
}
