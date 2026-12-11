import { Request, Response } from "express";
import { ApprovalDecision, QuotationStatus } from "@prisma/client";
import { z } from "zod";
import * as quotationService from "../services/quotation.service";
import { AppError } from "../utils/AppError";

const lineSchema = z.object({
  id: z.string().optional(),
  productId: z.string().min(1),
  quantity: z.number().positive(),
  unitPrice: z.number().nonnegative(),
  discountPercent: z.number().min(0).max(100).optional(),
  description: z.string().optional(),
});

const writeSchema = z.object({
  customerId: z.string().min(1),
  leadId: z.string().nullable().optional(),
  validUntil: z.string().nullable().optional(),
  paymentTerms: z.string().nullable().optional(),
  deliveryTerms: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  currency: z.string().optional(),
  lineItems: z.array(lineSchema).min(1),
});

const updateSchema = writeSchema.partial().extend({
  lineItems: z.array(lineSchema).min(1).optional(),
});

const listSchema = z.object({
  status: z.nativeEnum(QuotationStatus).optional(),
  customerId: z.string().optional(),
  q: z.string().optional(),
});

const commentSchema = z.object({
  comment: z.string().optional(),
  reason: z.string().optional(),
});

const counterSchema = z.object({
  note: z.string().optional(),
  onBehalfOfCustomer: z.boolean().optional(),
  overallProposedTotal: z.number().positive().optional(),
  overallDiscountPercent: z.number().min(0).max(100).optional(),
  lines: z
    .array(
      z.object({
        lineItemId: z.string().min(1),
        proposedUnitPrice: z.number().nonnegative().optional(),
        proposedDiscountPercent: z.number().min(0).max(100).optional(),
      }),
    )
    .optional(),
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
  res.json(await quotationService.listQuotations(actor(req), listSchema.parse(req.query)));
}

export async function pending(req: Request, res: Response) {
  res.json(await quotationService.listPendingApprovals(actor(req)));
}

export async function priceSuggestions(req: Request, res: Response) {
  const q = typeof req.query.q === "string" ? req.query.q : undefined;
  res.json(await quotationService.listPriceSuggestions(actor(req), q));
}

export async function approvalRule(req: Request, res: Response) {
  void req;
  res.json(await quotationService.getApprovalRule());
}

export async function get(req: Request, res: Response) {
  res.json(await quotationService.getQuotation(actor(req), param(req, "id")));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await quotationService.createQuotation(actor(req), writeSchema.parse(req.body)));
}

export async function update(req: Request, res: Response) {
  res.json(await quotationService.updateQuotation(actor(req), param(req, "id"), updateSchema.parse(req.body)));
}

export async function submitApproval(req: Request, res: Response) {
  res.json(await quotationService.submitForApproval(actor(req), param(req, "id")));
}

export async function approve(req: Request, res: Response) {
  const body = commentSchema.parse(req.body ?? {});
  res.json(await quotationService.decideApproval(actor(req), param(req, "id"), ApprovalDecision.APPROVED, body.comment));
}

export async function rejectApproval(req: Request, res: Response) {
  const body = commentSchema.parse(req.body ?? {});
  res.json(
    await quotationService.decideApproval(
      actor(req),
      param(req, "id"),
      ApprovalDecision.REJECTED,
      body.comment ?? body.reason,
    ),
  );
}

export async function send(req: Request, res: Response) {
  res.json(await quotationService.sendQuotation(actor(req), param(req, "id")));
}

export async function counterOffer(req: Request, res: Response) {
  res.status(201).json(await quotationService.submitCounterOffer(actor(req), param(req, "id"), counterSchema.parse(req.body)));
}

export async function markApproved(req: Request, res: Response) {
  res.json(await quotationService.markNegotiatedApproved(actor(req), param(req, "id")));
}

export async function accept(req: Request, res: Response) {
  res.json(await quotationService.acceptQuotation(actor(req), param(req, "id")));
}

export async function reject(req: Request, res: Response) {
  const body = commentSchema.parse(req.body ?? {});
  res.json(await quotationService.rejectQuotation(actor(req), param(req, "id"), body.reason ?? body.comment));
}

export async function pdf(req: Request, res: Response) {
  res.json(await quotationService.generateQuotationPdf(actor(req), param(req, "id")));
}
