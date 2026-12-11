import { Request, Response } from "express";
import { z } from "zod";
import * as dashboardService from "../services/dashboard.service";
import * as notificationService from "../services/notification.service";
import * as reportService from "../services/reportExport.service";
import { AppError } from "../utils/AppError";

function actor(req: Request) {
  if (!req.user) throw new AppError(401, "Authentication required");
  return req.user;
}

function param(req: Request, name: string) {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
}

const reportQuery = z.object({
  territoryId: z.string().optional(),
  salespersonId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  format: z.enum(["json", "csv", "pdf"]).optional(),
});

export async function dashboard(req: Request, res: Response) {
  res.json(await dashboardService.managementDashboard(actor(req)));
}

export async function notifications(req: Request, res: Response) {
  res.json(await notificationService.listNotifications(actor(req)));
}

export async function readNotification(req: Request, res: Response) {
  res.json(await notificationService.markNotificationRead(actor(req), param(req, "id")));
}

export async function readAll(req: Request, res: Response) {
  res.json(await notificationService.markAllNotificationsRead(actor(req)));
}

export async function registerDevice(req: Request, res: Response) {
  const body = z.object({ token: z.string().min(8), platform: z.string().optional() }).parse(req.body);
  res.status(201).json(await notificationService.registerPushDevice(actor(req), body.token, body.platform));
}

export async function sales(req: Request, res: Response) {
  res.json(await reportService.salesReport(actor(req), reportQuery.parse(req.query)));
}

export async function conversion(req: Request, res: Response) {
  res.json(await reportService.quotationConversionReport(actor(req), reportQuery.parse(req.query)));
}

export async function fulfillment(req: Request, res: Response) {
  res.json(await reportService.fulfillmentReport(actor(req), reportQuery.parse(req.query)));
}

export async function outstanding(req: Request, res: Response) {
  res.json(await reportService.outstandingPaymentsReport(actor(req), reportQuery.parse(req.query)));
}
