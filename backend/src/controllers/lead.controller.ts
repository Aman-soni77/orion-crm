import { Request, Response } from "express";
import { CustomerType, LeadStatus } from "@prisma/client";
import { z } from "zod";
import * as leadService from "../services/lead.service";
import { AppError } from "../utils/AppError";

const listSchema = z.object({
  status: z.nativeEnum(LeadStatus).optional(),
  territoryId: z.string().optional(),
  assignedSalespersonId: z.string().optional(),
  mine: z.enum(["true", "false"]).optional(),
  q: z.string().optional(),
});

const fieldLeadSchema = z.object({
  customerId: z.string().optional(),
  title: z.string().optional(),
  notes: z.string().optional(),
  prospectName: z.string().optional(),
  prospectCompany: z.string().optional(),
  prospectPhone: z.string().optional(),
  prospectEmail: z.string().optional(),
  territoryId: z.string().optional(),
  assignedSalespersonId: z.string().optional(),
  createCustomer: z.boolean().optional(),
});

const updateSchema = z.object({
  title: z.string().optional(),
  notes: z.string().optional(),
  status: z.nativeEnum(LeadStatus).optional(),
  lostReason: z.string().optional(),
  customerId: z.string().nullable().optional(),
});

const assignSchema = z.object({
  assignedSalespersonId: z.string().min(1),
  territoryId: z.string().optional(),
});

const convertSchema = z.object({
  customerId: z.string().optional(),
  companyName: z.string().optional(),
  contactName: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  type: z.nativeEnum(CustomerType).optional(),
  assignedSalespersonId: z.string().optional(),
  territoryId: z.string().optional(),
  notes: z.string().optional(),
});

function param(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
}

function actor(req: Request) {
  if (!req.user) throw new AppError(401, "Authentication required");
  return req.user;
}

export async function list(req: Request, res: Response) {
  const query = listSchema.parse(req.query);
  res.json(await leadService.listLeads(actor(req), { ...query, mine: query.mine === "true" }));
}

export async function get(req: Request, res: Response) {
  res.json(await leadService.getLead(actor(req), param(req, "id")));
}

export async function create(req: Request, res: Response) {
  const body = fieldLeadSchema.parse(req.body);
  res.status(201).json(await leadService.createFieldLead(actor(req), body));
}

export async function update(req: Request, res: Response) {
  const body = updateSchema.parse(req.body);
  res.json(await leadService.updateLead(actor(req), param(req, "id"), body));
}

export async function assign(req: Request, res: Response) {
  const body = assignSchema.parse(req.body);
  res.json(await leadService.assignLead(actor(req), param(req, "id"), body.assignedSalespersonId, body.territoryId));
}

export async function convert(req: Request, res: Response) {
  const body = convertSchema.parse(req.body ?? {});
  res.status(201).json(await leadService.convertEnquiry(actor(req), param(req, "id"), body));
}
