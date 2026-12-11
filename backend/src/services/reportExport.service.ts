import PDFDocument from "pdfkit";
import { FulfillmentType, OrderStatus, Prisma, QuotationStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { storeFile } from "../lib/storage";
import { Actor, customerScope, territoryIdsFor } from "../middleware/scope";
import { AppError } from "../utils/AppError";

type ReportFormat = "json" | "csv" | "pdf";

function num(value: Prisma.Decimal | number | null | undefined) {
  return value == null ? 0 : Number(value);
}

function csvEscape(value: unknown) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "No rows\n";
  const headers = Object.keys(rows[0]);
  return [headers.join(","), ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(","))].join("\n");
}

function toPdf(title: string, rows: Record<string, unknown>[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.fillColor("#1F3A4D").fontSize(18).text("Orion Wire Ropes");
    doc.fillColor("#1C2B33").fontSize(14).text(title);
    doc.moveDown(0.6);
    if (!rows.length) doc.fontSize(10).text("No rows for this report.");
    for (const row of rows) {
      if (doc.y > 740) doc.addPage();
      doc.fontSize(9).fillColor("#3E5561").text(
        Object.entries(row)
          .map(([key, value]) => `${key}: ${value ?? ""}`)
          .join("  ·  "),
      );
      doc.moveDown(0.25);
    }
    doc.end();
  });
}

async function exportReport(title: string, filename: string, rows: Record<string, unknown>[], format: ReportFormat) {
  if (format === "json") return { title, rows };
  const body = format === "csv" ? Buffer.from(toCsv(rows), "utf8") : await toPdf(title, rows);
  const stored = await storeFile({
    folder: "reports",
    originalName: `${filename}.${format}`,
    mimeType: format === "csv" ? "text/csv" : "application/pdf",
    body,
  });
  return { title, format, url: stored.url, rowCount: rows.length };
}

function dateRange(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) return undefined;
  const range: Prisma.DateTimeFilter = {};
  if (from) {
    const start = new Date(from);
    if (Number.isNaN(start.getTime())) throw new AppError(400, "from date is invalid");
    range.gte = start;
  }
  if (to) {
    const end = new Date(to);
    if (Number.isNaN(end.getTime())) throw new AppError(400, "to date is invalid");
    range.lte = end;
  }
  return range;
}

async function salesOrderWhere(
  actor: Actor,
  query: { territoryId?: string; salespersonId?: string; from?: string; to?: string },
): Promise<Prisma.OrderWhereInput> {
  if (
    actor.role !== Role.SUPER_ADMIN &&
    actor.role !== Role.DIRECTOR_MANAGEMENT &&
    actor.role !== Role.SALES_HEAD &&
    actor.role !== Role.REGIONAL_SALES_MANAGER &&
    actor.role !== Role.SALES_EXECUTIVE
  ) {
    throw new AppError(403, "Sales reports are limited to sales and management roles");
  }

  const createdAt = dateRange(query.from, query.to);
  const where: Prisma.OrderWhereInput = {
    status: { not: OrderStatus.CANCELLED },
    ...(createdAt ? { createdAt } : {}),
  };

  if (actor.role === Role.SALES_EXECUTIVE) {
    where.AND = [{ OR: [{ createdById: actor.id }, { customer: await customerScope(actor) }] }];
  } else if (actor.role === Role.REGIONAL_SALES_MANAGER) {
    const ids = await territoryIdsFor(actor.id);
    where.customer = { territoryId: { in: ids.length ? ids : ["__none__"] } };
  }

  if (query.territoryId) where.customer = { ...(where.customer as object), territoryId: query.territoryId };
  if (query.salespersonId) where.createdById = query.salespersonId;
  return where;
}

export async function salesReport(
  actor: Actor,
  query: { territoryId?: string; salespersonId?: string; from?: string; to?: string; format?: string },
) {
  const where = await salesOrderWhere(actor, query);
  const orders = await prisma.order.findMany({
    where,
    include: {
      customer: { select: { companyName: true, territory: { select: { name: true, code: true } } } },
      createdBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });
  const rows = orders.map((order) => ({
    orderNumber: order.orderNumber,
    customer: order.customerName ?? order.customer.companyName,
    territory: order.customer.territory?.name ?? "",
    salesperson: order.createdBy ? `${order.createdBy.firstName} ${order.createdBy.lastName}` : "",
    status: order.status,
    totalAmount: num(order.totalAmount),
    createdAt: order.createdAt.toISOString().slice(0, 10),
  }));
  return exportReport("Sales report", "sales-report", rows, parseFormat(query.format));
}

export async function quotationConversionReport(actor: Actor, query: { from?: string; to?: string; format?: string }) {
  if (
    actor.role !== Role.SUPER_ADMIN &&
    actor.role !== Role.DIRECTOR_MANAGEMENT &&
    actor.role !== Role.SALES_HEAD &&
    actor.role !== Role.REGIONAL_SALES_MANAGER &&
    actor.role !== Role.SALES_EXECUTIVE
  ) {
    throw new AppError(403, "Quotation reports are limited to sales and management roles");
  }
  const createdAt = dateRange(query.from, query.to);
  const where: Prisma.QuotationWhereInput = {
    ...(createdAt ? { createdAt } : {}),
    status: { not: QuotationStatus.DRAFT },
  };
  if (actor.role === Role.SALES_EXECUTIVE) where.createdById = actor.id;
  if (actor.role === Role.REGIONAL_SALES_MANAGER) where.customer = await customerScope(actor);

  const quotations = await prisma.quotation.findMany({
    where,
    select: { status: true, sentAt: true },
  });
  const sent = quotations.filter((item) => item.sentAt || item.status !== QuotationStatus.PENDING_APPROVAL).length;
  const accepted = quotations.filter((item) => item.status === QuotationStatus.ACCEPTED).length;
  const rate = sent === 0 ? 0 : Math.round((accepted / sent) * 1000) / 10;
  const rows = [
    { metric: "Sent or later", value: sent },
    { metric: "Accepted", value: accepted },
    { metric: "Conversion rate %", value: rate },
  ];
  return exportReport("Quotation conversion", "quotation-conversion", rows, parseFormat(query.format));
}

export async function fulfillmentReport(actor: Actor, query: { from?: string; to?: string; format?: string }) {
  if (
    actor.role !== Role.SUPER_ADMIN &&
    actor.role !== Role.DIRECTOR_MANAGEMENT &&
    actor.role !== Role.SALES_HEAD &&
    actor.role !== Role.OPERATIONS_TEAM &&
    actor.role !== Role.REGIONAL_SALES_MANAGER
  ) {
    throw new AppError(403, "Fulfillment reports are limited to operations and management");
  }
  const createdAt = dateRange(query.from, query.to);
  const lines = await prisma.orderLineItem.findMany({
    where: {
      fulfillmentType: { not: null },
      ...(createdAt ? { order: { createdAt } } : {}),
      ...(actor.role === Role.REGIONAL_SALES_MANAGER ? { order: { customer: await customerScope(actor) } } : {}),
    },
    include: { order: { select: { orderNumber: true, status: true } } },
    take: 2000,
  });
  const stock = lines.filter((line) => line.fulfillmentType === FulfillmentType.STOCK).length;
  const production = lines.filter((line) => line.fulfillmentType === FulfillmentType.CUSTOM_PRODUCTION).length;
  const rows = [
    { metric: "Stock lines", value: stock },
    { metric: "Custom production lines", value: production },
    { metric: "Total fulfilled lines", value: lines.length },
    ...lines.map((line) => ({
      metric: line.order.orderNumber,
      value: line.fulfillmentType,
      product: line.productName ?? line.description,
      quantity: num(line.quantity),
    })),
  ];
  return exportReport("Order fulfillment", "order-fulfillment", rows, parseFormat(query.format));
}

export async function outstandingPaymentsReport(actor: Actor, query: { format?: string }) {
  if (
    actor.role !== Role.ACCOUNTS_TEAM &&
    actor.role !== Role.DIRECTOR_MANAGEMENT &&
    actor.role !== Role.SUPER_ADMIN &&
    actor.role !== Role.SALES_HEAD
  ) {
    throw new AppError(403, "Outstanding payment reports are limited to accounts and management");
  }
  const invoices = await prisma.invoice.findMany({
    where: { amountDue: { gt: 0 } },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });
  const rows = invoices.map((invoice) => ({
    invoiceNumber: invoice.invoiceNumber,
    orderNumber: invoice.orderNumber ?? "",
    customer: invoice.customerName ?? "",
    paymentStatus: invoice.paymentStatus,
    totalAmount: num(invoice.totalAmount),
    amountPaid: num(invoice.amountPaid),
    amountDue: num(invoice.amountDue),
  }));
  return exportReport("Outstanding payments", "outstanding-payments", rows, parseFormat(query.format));
}

function parseFormat(value?: string): ReportFormat {
  if (!value || value === "json") return "json";
  if (value === "csv" || value === "pdf") return value;
  throw new AppError(400, "format must be json, csv, or pdf");
}
