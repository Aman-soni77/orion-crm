import { Request, Response } from "express";
import { DispatchStatus, OrderStatus, PaymentMethod, ProductionJobStatus } from "@prisma/client";
import { z } from "zod";
import * as orderService from "../services/order.service";
import { AppError } from "../utils/AppError";

function param(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
}

function actor(req: Request) {
  if (!req.user) throw new AppError(401, "Authentication required");
  return req.user;
}

const listSchema = z.object({
  status: z.nativeEnum(OrderStatus).optional(),
  customerId: z.string().optional(),
});

export async function list(req: Request, res: Response) {
  res.json(await orderService.listOrders(actor(req), listSchema.parse(req.query)));
}

export async function pipeline(req: Request, res: Response) {
  res.json(await orderService.orderPipeline(actor(req)));
}

export async function get(req: Request, res: Response) {
  res.json(await orderService.getOrder(actor(req), param(req, "id")));
}

export async function convert(req: Request, res: Response) {
  res.status(201).json(await orderService.convertAcceptedQuotation(actor(req), param(req, "quotationId")));
}

export async function recordPo(req: Request, res: Response) {
  const poNumber = typeof req.body?.poNumber === "string" ? req.body.poNumber : undefined;
  const file = req.file
    ? { originalname: req.file.originalname, mimetype: req.file.mimetype, buffer: req.file.buffer }
    : undefined;
  res.json(await orderService.recordPurchaseOrder(actor(req), param(req, "id"), { poNumber, file }));
}

export async function verifyPo(req: Request, res: Response) {
  const body = z.object({ poNumber: z.string().optional() }).parse(req.body ?? {});
  res.json(await orderService.verifyPurchaseOrder(actor(req), param(req, "id"), body.poNumber));
}

export async function confirm(req: Request, res: Response) {
  res.json(await orderService.confirmOrderForActor(actor(req), param(req, "id")));
}

export async function ready(req: Request, res: Response) {
  res.json(await orderService.markReadyToDispatch(actor(req), param(req, "id")));
}

export async function dispatch(req: Request, res: Response) {
  const body = z
    .object({
      carrier: z.string().min(1),
      trackingReference: z.string().optional(),
      transportDetails: z.string().optional(),
      dispatchedAt: z.string().optional(),
    })
    .parse(req.body);
  res.json(await orderService.dispatchOrder(actor(req), param(req, "id"), body));
}

export async function delivery(req: Request, res: Response) {
  const body = z.object({ deliveryStatus: z.nativeEnum(DispatchStatus) }).parse(req.body);
  res.json(await orderService.updateDeliveryStatus(actor(req), param(req, "id"), body.deliveryStatus));
}

export async function createInvoice(req: Request, res: Response) {
  res.status(201).json(await orderService.generateInvoice(actor(req), param(req, "id")));
}

export async function inventory(req: Request, res: Response) {
  res.json(await orderService.listInventory(actor(req)));
}

export async function updateInventory(req: Request, res: Response) {
  const body = z.object({ availableQty: z.number().nonnegative() }).parse(req.body);
  res.json(await orderService.setInventory(actor(req), param(req, "productId"), body.availableQty));
}

export async function jobs(req: Request, res: Response) {
  const status = typeof req.query.status === "string" ? z.nativeEnum(ProductionJobStatus).parse(req.query.status) : undefined;
  res.json(await orderService.listProductionJobs(actor(req), status));
}

export async function updateJob(req: Request, res: Response) {
  const body = z.object({ status: z.nativeEnum(ProductionJobStatus), notes: z.string().optional() }).parse(req.body);
  res.json(await orderService.updateProductionJob(actor(req), param(req, "id"), body));
}

export async function invoices(req: Request, res: Response) {
  res.json(await orderService.listInvoices(actor(req), req.query.outstanding === "true"));
}

export async function outstanding(req: Request, res: Response) {
  res.json(await orderService.listInvoices(actor(req), true));
}

export async function invoice(req: Request, res: Response) {
  res.json(await orderService.getInvoice(actor(req), param(req, "id")));
}

export async function invoicePdf(req: Request, res: Response) {
  res.json(await orderService.generateInvoicePdf(actor(req), param(req, "id")));
}

export async function payment(req: Request, res: Response) {
  const body = z
    .object({
      amount: z.number().positive(),
      method: z.nativeEnum(PaymentMethod),
      reference: z.string().optional(),
      paidAt: z.string().optional(),
      notes: z.string().optional(),
    })
    .parse(req.body);
  res.status(201).json(await orderService.recordPayment(actor(req), param(req, "id"), body));
}
