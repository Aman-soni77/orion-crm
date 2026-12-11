import { Request, Response } from "express";
import { CustomerType } from "@prisma/client";
import { z } from "zod";
import * as customerService from "../services/customer.service";
import { AppError } from "../utils/AppError";

const contactSchema = z.object({
  name: z.string().min(1),
  designation: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  isPrimary: z.boolean().optional(),
});

const customerSchema = z.object({
  companyName: z.string().min(1),
  legalName: z.string().nullable().optional(),
  type: z.nativeEnum(CustomerType).optional(),
  taxId: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  addressLine1: z.string().nullable().optional(),
  addressLine2: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  postalCode: z.string().nullable().optional(),
  country: z.string().optional(),
  assignedSalespersonId: z.string().nullable().optional(),
  territoryId: z.string().nullable().optional(),
  requirementNotes: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  contacts: z.array(contactSchema).optional(),
});

const listSchema = z.object({
  q: z.string().optional(),
  type: z.nativeEnum(CustomerType).optional(),
  territoryId: z.string().optional(),
  assignedSalespersonId: z.string().optional(),
  includeInactive: z.enum(["true", "false"]).optional(),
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
  res.json(
    await customerService.listCustomers(actor(req), {
      ...query,
      includeInactive: query.includeInactive === "true",
    }),
  );
}

export async function get(req: Request, res: Response) {
  res.json(await customerService.getCustomer(actor(req), param(req, "id")));
}

export async function history(req: Request, res: Response) {
  res.json(await customerService.getCustomerHistory(actor(req), param(req, "id")));
}

export async function create(req: Request, res: Response) {
  const body = customerSchema.parse(req.body);
  res.status(201).json(await customerService.createCustomer(actor(req), body));
}

export async function update(req: Request, res: Response) {
  const body = customerSchema.partial().parse(req.body);
  res.json(await customerService.updateCustomer(actor(req), param(req, "id"), body));
}

export async function remove(req: Request, res: Response) {
  res.json(await customerService.deactivateCustomer(actor(req), param(req, "id")));
}
