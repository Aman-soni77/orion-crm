import { Request, Response } from "express";
import { z } from "zod";
import * as visitService from "../services/visit.service";
import * as followUpService from "../services/followUp.service";
import * as performanceService from "../services/performance.service";
import { AppError } from "../utils/AppError";

function param(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
}

function actor(req: Request) {
  if (!req.user) throw new AppError(401, "Authentication required");
  return req.user;
}

const checkInSchema = z.object({
  customerId: z.string().min(1),
  leadId: z.string().optional(),
  visitId: z.string().optional(),
  latitude: z.number(),
  longitude: z.number(),
});

const checkOutSchema = z.object({
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

const reportSchema = z.object({
  meetingReportNotes: z.string().min(3),
  outcome: z.string().optional(),
  nextAction: z.string().optional(),
  followUpAt: z.string().optional(),
  followUpNote: z.string().optional(),
});

const plannedSchema = z.object({
  customerId: z.string().min(1),
  leadId: z.string().optional(),
  plannedAt: z.string().optional(),
});

export async function list(req: Request, res: Response) {
  const query = z
    .object({ mine: z.enum(["true", "false"]).optional(), customerId: z.string().optional() })
    .parse(req.query);
  res.json(await visitService.listVisits(actor(req), { mine: query.mine === "true", customerId: query.customerId }));
}

export async function get(req: Request, res: Response) {
  res.json(await visitService.getVisit(actor(req), param(req, "id")));
}

export async function create(req: Request, res: Response) {
  const body = plannedSchema.parse(req.body);
  res.status(201).json(await visitService.createPlannedVisit(actor(req), body));
}

export async function checkIn(req: Request, res: Response) {
  const body = checkInSchema.parse(req.body);
  res.status(201).json(await visitService.checkIn(actor(req), body));
}

export async function checkOut(req: Request, res: Response) {
  const body = checkOutSchema.parse(req.body ?? {});
  res.json(await visitService.checkOut(actor(req), param(req, "id"), body));
}

export async function report(req: Request, res: Response) {
  const body = reportSchema.parse(req.body);
  res.json(await visitService.saveVisitReport(actor(req), param(req, "id"), body));
}

export async function listFollowUps(req: Request, res: Response) {
  const query = z
    .object({ includeCompleted: z.enum(["true", "false"]).optional(), mine: z.enum(["true", "false"]).optional() })
    .parse(req.query);
  res.json(
    await followUpService.listFollowUps(actor(req), {
      includeCompleted: query.includeCompleted === "true",
      mine: query.mine === "true",
    }),
  );
}

export async function createFollowUp(req: Request, res: Response) {
  const body = z
    .object({
      dueAt: z.string().min(1),
      note: z.string().min(1),
      customerId: z.string().optional(),
      leadId: z.string().optional(),
      visitId: z.string().optional(),
      salespersonId: z.string().optional(),
    })
    .parse(req.body);
  res.status(201).json(await followUpService.createFollowUp(actor(req), body));
}

export async function completeFollowUp(req: Request, res: Response) {
  res.json(await followUpService.completeFollowUp(actor(req), param(req, "id")));
}

export async function performance(req: Request, res: Response) {
  const query = z
    .object({ territoryId: z.string().optional(), from: z.string().optional(), to: z.string().optional() })
    .parse(req.query);
  res.json(await performanceService.salesPerformance(actor(req), query));
}

export async function salespeople(req: Request, res: Response) {
  res.json(await performanceService.listSalespeople(actor(req)));
}

export async function territories(req: Request, res: Response) {
  res.json(await performanceService.listTerritories(actor(req)));
}
