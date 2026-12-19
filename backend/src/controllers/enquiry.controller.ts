import { Request, Response } from "express";
import { EnquirySource } from "@prisma/client";
import { z } from "zod";
import * as enquiryService from "../services/enquiry.service";
import { AppError } from "../utils/AppError";

const createSchema = z.object({
  message: z.string().optional().default(""),
  source: z.nativeEnum(EnquirySource).optional(),
  guestName: z.string().optional(),
  guestEmail: z.string().email().optional().or(z.literal("")),
  guestPhone: z.string().optional(),
  guestCompany: z.string().optional(),
  products: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().positive().optional(),
        unit: z.string().optional(),
        notes: z.string().optional(),
        diameterMm: z.number().positive().optional(),
        grade: z.string().optional(),
        coreType: z.string().optional(),
        pieces: z.number().int().positive().optional(),
        application: z.string().optional(),
        delivery: z.string().optional(),
      }),
    )
    .min(1),
});

function param(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
}

export async function create(req: Request, res: Response) {
  const body = createSchema.parse(req.body);
  const enquiry = await enquiryService.createEnquiry(
    {
      ...body,
      guestEmail: body.guestEmail || undefined,
    },
    req.user,
  );
  res.status(201).json(enquiry);
}

export async function list(req: Request, res: Response) {
  if (!req.user) throw new AppError(401, "Authentication required");
  res.json(await enquiryService.listEnquiries(req.user));
}

export async function get(req: Request, res: Response) {
  if (!req.user) throw new AppError(401, "Authentication required");
  res.json(await enquiryService.getEnquiry(param(req, "id"), req.user));
}
