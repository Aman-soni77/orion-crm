import crypto from "crypto";
import {
  ApprovalDecision,
  CounterOfferStatus,
  Prisma,
  ProductStatus,
  QuotationStatus,
  Role,
} from "@prisma/client";
import { prisma } from "../lib/prisma";
import { storeFile } from "../lib/storage";
import { Actor, assertCustomerAccess, customerScope } from "../middleware/scope";
import { AppError } from "../utils/AppError";
import { DISCOUNT_APPROVAL_RULE_KEY, getDiscountApprovalThreshold } from "./businessRule.service";
import { buildQuotationPdf } from "./quotationPdf.service";
import { notifyRoles, notifyUsers, safeNotify } from "./notification.service";

const APPROVER_ROLES: Role[] = [Role.SALES_HEAD, Role.DIRECTOR_MANAGEMENT, Role.SUPER_ADMIN];
const WRITER_ROLES: Role[] = [
  Role.SALES_EXECUTIVE,
  Role.SALES_HEAD,
  Role.REGIONAL_SALES_MANAGER,
  Role.SUPER_ADMIN,
];

type Tx = Omit<typeof prisma, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

const quotationInclude = {
  customer: {
    select: {
      id: true,
      companyName: true,
      legalName: true,
      email: true,
      phone: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      state: true,
      postalCode: true,
      country: true,
      taxId: true,
      territoryId: true,
      assignedSalespersonId: true,
    },
  },
  lead: { select: { id: true, leadNumber: true, title: true, status: true } },
  order: { select: { id: true, orderNumber: true, status: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
  approver: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
  lineItems: {
    where: { isActive: true },
    orderBy: { sortOrder: "asc" as const },
    include: {
      product: {
        select: {
          id: true,
          sku: true,
          name: true,
          construction: true,
          diameterMm: true,
          grade: true,
          coating: true,
          coreType: true,
          standard: true,
          unit: true,
        },
      },
    },
  },
  revisions: {
    orderBy: { changedAt: "asc" as const },
    include: { changedBy: { select: { id: true, firstName: true, lastName: true, role: true } } },
  },
  versions: {
    orderBy: { versionNumber: "asc" as const },
    select: { id: true, versionNumber: true, status: true, createdAt: true, createdById: true, notes: true },
  },
  approvals: {
    orderBy: { createdAt: "asc" as const },
    include: { actor: { select: { id: true, firstName: true, lastName: true, role: true } } },
  },
  counterOffers: {
    orderBy: { createdAt: "asc" as const },
    include: {
      submittedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
      lines: true,
    },
  },
} satisfies Prisma.QuotationInclude;

type QuotationRecord = Prisma.QuotationGetPayload<{ include: typeof quotationInclude }>;

export interface QuotationLineInput {
  id?: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  description?: string;
}

export interface QuotationWriteInput {
  customerId: string;
  leadId?: string | null;
  validUntil?: string | null;
  paymentTerms?: string | null;
  deliveryTerms?: string | null;
  notes?: string | null;
  discountPercent?: number;
  currency?: string;
  lineItems: QuotationLineInput[];
}

export interface CounterOfferInput {
  note?: string;
  onBehalfOfCustomer?: boolean;
  overallProposedTotal?: number;
  overallDiscountPercent?: number;
  lines?: { lineItemId: string; proposedUnitPrice?: number; proposedDiscountPercent?: number }[];
}

function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function num(value: Prisma.Decimal | number | null | undefined): number {
  if (value == null) return 0;
  return Number(value);
}

function productSpec(product: QuotationRecord["lineItems"][number]["product"]): string {
  return [
    product.construction,
    `${Number(product.diameterMm)} mm`,
    `grade ${product.grade}`,
    product.coating,
    product.coreType,
    product.standard,
  ]
    .filter(Boolean)
    .join(" · ");
}

function canWrite(role: Role): boolean {
  return WRITER_ROLES.includes(role);
}

function isApprover(role: Role): boolean {
  return APPROVER_ROLES.includes(role);
}

async function quotationScope(actor: Actor): Promise<Prisma.QuotationWhereInput> {
  if (actor.role === Role.CUSTOMER_DEALER) {
    return {
      customerId: actor.customerId ?? "__none__",
      status: { notIn: [QuotationStatus.DRAFT, QuotationStatus.PENDING_APPROVAL] },
    };
  }

  const customers = await customerScope(actor);
  if (actor.role === Role.SALES_EXECUTIVE) {
    return { OR: [{ createdById: actor.id }, { customer: customers }] };
  }
  return { customer: customers };
}

async function loadQuotation(id: string): Promise<QuotationRecord> {
  const quotation = await prisma.quotation.findUnique({ where: { id }, include: quotationInclude });
  if (!quotation) throw new AppError(404, "Quotation not found");
  return quotation;
}

async function assertQuotationAccess(actor: Actor, id: string): Promise<QuotationRecord> {
  const scope = await quotationScope(actor);
  const visible = await prisma.quotation.findFirst({ where: { id, ...scope }, select: { id: true } });
  if (!visible) throw new AppError(404, "Quotation not found");
  const quotation = await expireIfNeeded(await loadQuotation(id));
  return quotation;
}

async function expireIfNeeded(quotation: QuotationRecord): Promise<QuotationRecord> {
  if (!quotation.validUntil || quotation.validUntil.getTime() >= Date.now()) return quotation;
  const open: QuotationStatus[] = [
    QuotationStatus.SENT,
    QuotationStatus.NEGOTIATING,
    QuotationStatus.APPROVED,
    QuotationStatus.PENDING_APPROVAL,
  ];
  if (!open.includes(quotation.status)) return quotation;
  await prisma.quotation.update({ where: { id: quotation.id }, data: { status: QuotationStatus.EXPIRED } });
  return loadQuotation(quotation.id);
}

function serializeQuotation(quotation: QuotationRecord, actor: Actor) {
  const customerView = actor.role === Role.CUSTOMER_DEALER;
  return {
    id: quotation.id,
    quotationNumber: quotation.quotationNumber,
    currentVersion: quotation.currentVersion,
    status: quotation.status,
    customerId: quotation.customerId,
    leadId: quotation.leadId,
    customer: {
      id: quotation.customer.id,
      companyName: quotation.customer.companyName,
      legalName: quotation.customer.legalName,
      email: quotation.customer.email,
      phone: quotation.customer.phone,
      city: quotation.customer.city,
      state: quotation.customer.state,
      country: quotation.customer.country,
    },
    lead: quotation.lead,
    order: quotation.order,
    createdBy: quotation.createdBy,
    approver: customerView ? null : quotation.approver,
    discountPercent: num(quotation.discountPercent),
    maxDiscountPercent: num(quotation.maxDiscountPercent),
    requiresApproval: quotation.requiresApproval,
    approvalRuleKey: customerView ? null : quotation.approvalRuleKey,
    approvedAt: quotation.approvedAt,
    approvedDiscountPercent: quotation.approvedDiscountPercent == null ? null : num(quotation.approvedDiscountPercent),
    approvalComment: customerView ? null : quotation.approvalComment,
    submittedForApprovalAt: quotation.submittedForApprovalAt,
    sentAt: quotation.sentAt,
    validUntil: quotation.validUntil,
    paymentTerms: quotation.paymentTerms,
    deliveryTerms: quotation.deliveryTerms,
    notes: quotation.notes,
    currency: quotation.currency,
    subtotal: num(quotation.subtotal),
    discountAmount: num(quotation.discountAmount),
    taxAmount: num(quotation.taxAmount),
    totalAmount: num(quotation.totalAmount),
    pdfUrl: quotation.pdfUrl,
    pdfGeneratedAt: quotation.pdfGeneratedAt,
    createdAt: quotation.createdAt,
    updatedAt: quotation.updatedAt,
    lineItems: quotation.lineItems.map((line) => ({
      id: line.id,
      productId: line.productId,
      description: line.description,
      quantity: num(line.quantity),
      unitPrice: num(line.unitPrice),
      discountPercent: num(line.discountPercent),
      discountAmount: num(line.discountAmount),
      lineTotal: num(line.lineTotal),
      sortOrder: line.sortOrder,
      product: {
        id: line.product.id,
        sku: line.product.sku,
        name: line.product.name,
        spec: productSpec(line.product),
        unit: line.product.unit,
      },
    })),
    revisions: quotation.revisions.map((revision) => ({
      id: revision.id,
      lineItemId: revision.lineItemId,
      fieldName: revision.fieldName,
      oldValue: revision.oldValue,
      newValue: revision.newValue,
      reason: revision.reason,
      changedAt: revision.changedAt,
      changedBy: revision.changedBy,
      quotationVersionId: revision.quotationVersionId,
    })),
    versions: customerView ? [] : quotation.versions,
    approvals: customerView
      ? []
      : quotation.approvals.map((approval) => ({
          id: approval.id,
          decision: approval.decision,
          discountPercent: num(approval.discountPercent),
          maxLineDiscountPercent: num(approval.maxLineDiscountPercent),
          thresholdPercent: num(approval.thresholdPercent),
          comment: approval.comment,
          createdAt: approval.createdAt,
          actor: approval.actor,
        })),
    counterOffers: quotation.counterOffers.map((offer) => ({
      id: offer.id,
      onBehalfOfCustomer: offer.onBehalfOfCustomer,
      overallProposedTotal: offer.overallProposedTotal == null ? null : num(offer.overallProposedTotal),
      overallDiscountPercent: offer.overallDiscountPercent == null ? null : num(offer.overallDiscountPercent),
      note: offer.note,
      status: offer.status,
      createdAt: offer.createdAt,
      submittedBy: offer.submittedBy,
      lines: offer.lines.map((line) => ({
        id: line.id,
        lineItemId: line.lineItemId,
        proposedUnitPrice: line.proposedUnitPrice == null ? null : num(line.proposedUnitPrice),
        proposedDiscountPercent: line.proposedDiscountPercent == null ? null : num(line.proposedDiscountPercent),
      })),
    })),
  };
}

interface ComputedLine {
  productId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  lineTotal: number;
  gross: number;
  sortOrder: number;
}

interface ComputedTotals {
  lines: ComputedLine[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  discountPercent: number;
  maxDiscountPercent: number;
  maxLineDiscountPercent: number;
  effectiveDiscountPercent: number;
}

async function computeTotals(lines: QuotationLineInput[], headerDiscount: number): Promise<ComputedTotals> {
  if (!lines.length) throw new AppError(400, "Add at least one line item");
  if (headerDiscount < 0 || headerDiscount > 100) throw new AppError(400, "Overall discount must be between 0 and 100");

  const productIds = [...new Set(lines.map((line) => line.productId))];
  const products = await prisma.product.findMany({ where: { id: { in: productIds } } });
  const byId = new Map(products.map((product) => [product.id, product]));

  const computed: ComputedLine[] = lines.map((line, index) => {
    const product = byId.get(line.productId);
    if (!product || product.status === ProductStatus.ARCHIVED) {
      throw new AppError(400, "Each line must reference an available product");
    }
    if (!(line.quantity > 0)) throw new AppError(400, "Quantity must be greater than zero");
    if (line.unitPrice < 0) throw new AppError(400, "Unit price cannot be negative");
    const discountPercent = line.discountPercent ?? 0;
    if (discountPercent < 0 || discountPercent > 100) throw new AppError(400, "Line discount must be between 0 and 100");
    const quantity = money(line.quantity);
    const unitPrice = money(line.unitPrice);
    const gross = money(quantity * unitPrice);
    const discountAmount = money((gross * discountPercent) / 100);
    return {
      productId: product.id,
      description: line.description?.trim() || product.name,
      quantity,
      unitPrice,
      discountPercent: money(discountPercent),
      discountAmount,
      lineTotal: money(gross - discountAmount),
      gross,
      sortOrder: index,
    };
  });

  const subtotal = money(computed.reduce((sum, line) => sum + line.gross, 0));
  const afterLines = money(computed.reduce((sum, line) => sum + line.lineTotal, 0));
  const headerDiscountAmount = money((afterLines * headerDiscount) / 100);
  const totalAmount = money(afterLines - headerDiscountAmount);
  const discountAmount = money(subtotal - totalAmount);
  const effectiveDiscountPercent = subtotal > 0 ? money((discountAmount / subtotal) * 100) : 0;
  const maxLineDiscountPercent = computed.reduce((max, line) => Math.max(max, line.discountPercent), 0);
  const maxDiscountPercent = money(Math.max(maxLineDiscountPercent, headerDiscount, effectiveDiscountPercent));

  return {
    lines: computed,
    subtotal,
    discountAmount,
    taxAmount: 0,
    totalAmount,
    discountPercent: money(headerDiscount),
    maxDiscountPercent,
    maxLineDiscountPercent,
    effectiveDiscountPercent,
  };
}

async function approvalNeeded(totals: ComputedTotals): Promise<{ required: boolean; threshold: number }> {
  const threshold = await getDiscountApprovalThreshold();
  const required =
    totals.maxLineDiscountPercent > threshold ||
    totals.discountPercent > threshold ||
    totals.effectiveDiscountPercent > threshold;
  return { required, threshold };
}

function approvalCovers(quotation: {
  requiresApproval: boolean;
  approvedAt: Date | null;
  approvedDiscountPercent: Prisma.Decimal | null;
  maxDiscountPercent: Prisma.Decimal | number;
}): boolean {
  if (!quotation.requiresApproval) return true;
  if (!quotation.approvedAt || quotation.approvedDiscountPercent == null) return false;
  return num(quotation.maxDiscountPercent) <= num(quotation.approvedDiscountPercent) + 0.001;
}

function snapshotOf(totals: ComputedTotals, status: QuotationStatus) {
  return {
    status,
    discountPercent: totals.discountPercent,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    taxAmount: totals.taxAmount,
    totalAmount: totals.totalAmount,
    maxDiscountPercent: totals.maxDiscountPercent,
    lineItems: totals.lines.map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      discountPercent: line.discountPercent,
      lineTotal: line.lineTotal,
    })),
  } satisfies Prisma.InputJsonValue;
}

async function writeVersion(
  tx: Tx,
  params: {
    quotationId: string;
    versionNumber: number;
    status: QuotationStatus;
    createdById: string;
    snapshot: Prisma.InputJsonValue;
    notes?: string;
  },
) {
  return tx.quotationVersion.create({
    data: {
      quotationId: params.quotationId,
      versionNumber: params.versionNumber,
      status: params.status,
      createdById: params.createdById,
      snapshot: params.snapshot,
      notes: params.notes,
    },
  });
}

async function writeRevision(
  tx: Tx,
  params: {
    quotationId: string;
    quotationVersionId: string;
    lineItemId?: string | null;
    fieldName: string;
    oldValue: string | null;
    newValue: string | null;
    reason?: string;
    changedById: string;
  },
) {
  return tx.quotationRevision.create({
    data: {
      quotationId: params.quotationId,
      quotationVersionId: params.quotationVersionId,
      lineItemId: params.lineItemId ?? undefined,
      fieldName: params.fieldName,
      oldValue: params.oldValue,
      newValue: params.newValue,
      reason: params.reason,
      changedById: params.changedById,
    },
  });
}

function nextQuotationNumber(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `QT-${stamp}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function parseDate(value?: string | null): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new AppError(400, "Validity date is invalid");
  return date;
}

async function assertLeadLink(actor: Actor, customerId: string, leadId?: string | null) {
  if (!leadId) return;
  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) throw new AppError(404, "Lead not found");
  if (lead.customerId && lead.customerId !== customerId) {
    throw new AppError(400, "Lead does not belong to the selected customer");
  }
  void actor;
}

export async function listQuotations(
  actor: Actor,
  query: { status?: QuotationStatus; customerId?: string; q?: string },
) {
  const scope = await quotationScope(actor);
  const rows = await prisma.quotation.findMany({
    where: {
      AND: [
        scope,
        query.status ? { status: query.status } : {},
        query.customerId ? { customerId: query.customerId } : {},
        query.q
          ? {
              OR: [
                { quotationNumber: { contains: query.q, mode: "insensitive" } },
                { customer: { companyName: { contains: query.q, mode: "insensitive" } } },
              ],
            }
          : {},
      ],
    },
    include: quotationInclude,
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  const fresh = [];
  for (const row of rows) fresh.push(await expireIfNeeded(row));
  return fresh.map((row) => serializeQuotation(row, actor));
}

export async function listPendingApprovals(actor: Actor) {
  if (!isApprover(actor.role)) throw new AppError(403, "Only a Sales Head or Director can review discount approvals");
  return listQuotations(actor, { status: QuotationStatus.PENDING_APPROVAL });
}

export async function getQuotation(actor: Actor, id: string) {
  const quotation = await assertQuotationAccess(actor, id);
  return serializeQuotation(quotation, actor);
}

export async function listPriceSuggestions(actor: Actor, q?: string) {
  if (!canWrite(actor.role)) throw new AppError(403, "Quotation pricing is limited to sales roles");
  const products = await prisma.product.findMany({
    where: {
      status: ProductStatus.ACTIVE,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    take: 100,
    select: {
      id: true,
      sku: true,
      name: true,
      unit: true,
      construction: true,
      diameterMm: true,
      grade: true,
      coating: true,
      coreType: true,
      standard: true,
      minOrderQty: true,
      internalListPrice: true,
    },
  });

  return products.map((product) => ({
    id: product.id,
    sku: product.sku,
    name: product.name,
    unit: product.unit,
    spec: [product.construction, `${Number(product.diameterMm)} mm`, product.grade, product.coating].join(" · "),
    minOrderQty: product.minOrderQty == null ? null : Number(product.minOrderQty),
    suggestedUnitPrice: product.internalListPrice == null ? null : Number(product.internalListPrice),
  }));
}

export async function getApprovalRule() {
  const threshold = await getDiscountApprovalThreshold();
  return { key: DISCOUNT_APPROVAL_RULE_KEY, thresholdPercent: threshold };
}

export async function createQuotation(actor: Actor, input: QuotationWriteInput) {
  if (!canWrite(actor.role)) throw new AppError(403, "You cannot create quotations");
  await assertCustomerAccess(actor, input.customerId, true);
  await assertLeadLink(actor, input.customerId, input.leadId);

  const totals = await computeTotals(input.lineItems, input.discountPercent ?? 0);
  const approval = await approvalNeeded(totals);
  const validUntil = parseDate(input.validUntil) ?? null;

  const created = await prisma.$transaction(async (tx) => {
    const quotation = await tx.quotation.create({
      data: {
        quotationNumber: nextQuotationNumber(),
        customerId: input.customerId,
        leadId: input.leadId || null,
        createdById: actor.id,
        status: QuotationStatus.DRAFT,
        discountPercent: totals.discountPercent,
        maxDiscountPercent: totals.maxDiscountPercent,
        requiresApproval: approval.required,
        approvalRuleKey: approval.required ? DISCOUNT_APPROVAL_RULE_KEY : null,
        validUntil,
        paymentTerms: input.paymentTerms ?? null,
        deliveryTerms: input.deliveryTerms ?? null,
        notes: input.notes ?? null,
        currency: input.currency || "INR",
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        lineItems: {
          create: totals.lines.map((line) => ({
            productId: line.productId,
            description: line.description,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            discountPercent: line.discountPercent,
            discountAmount: line.discountAmount,
            lineTotal: line.lineTotal,
            sortOrder: line.sortOrder,
          })),
        },
      },
      include: { lineItems: { orderBy: { sortOrder: "asc" } } },
    });

    const version = await writeVersion(tx, {
      quotationId: quotation.id,
      versionNumber: 1,
      status: QuotationStatus.DRAFT,
      createdById: actor.id,
      snapshot: snapshotOf(totals, QuotationStatus.DRAFT),
      notes: "Initial quotation prices",
    });

    for (const line of quotation.lineItems) {
      await writeRevision(tx, {
        quotationId: quotation.id,
        quotationVersionId: version.id,
        lineItemId: line.id,
        fieldName: "unitPrice",
        oldValue: null,
        newValue: line.unitPrice.toString(),
        reason: "Initial price",
        changedById: actor.id,
      });
      await writeRevision(tx, {
        quotationId: quotation.id,
        quotationVersionId: version.id,
        lineItemId: line.id,
        fieldName: "discountPercent",
        oldValue: null,
        newValue: line.discountPercent.toString(),
        reason: "Initial discount",
        changedById: actor.id,
      });
      await writeRevision(tx, {
        quotationId: quotation.id,
        quotationVersionId: version.id,
        lineItemId: line.id,
        fieldName: "quantity",
        oldValue: null,
        newValue: line.quantity.toString(),
        reason: "Initial quantity",
        changedById: actor.id,
      });
    }

    await writeRevision(tx, {
      quotationId: quotation.id,
      quotationVersionId: version.id,
      fieldName: "discountPercent",
      oldValue: null,
      newValue: totals.discountPercent.toString(),
      reason: "Initial overall discount",
      changedById: actor.id,
    });

    return quotation.id;
  });

  return getQuotation(actor, created);
}

function lineKey(line: { productId: string; sortOrder: number }) {
  return `${line.sortOrder}:${line.productId}`;
}

export async function updateQuotation(actor: Actor, id: string, input: Partial<QuotationWriteInput>) {
  if (!canWrite(actor.role)) throw new AppError(403, "You cannot revise quotations");
  const current = await assertQuotationAccess(actor, id);
  if (current.status !== QuotationStatus.DRAFT) {
    throw new AppError(409, "Only a draft quotation can be edited. Record a counter-offer to change a sent price.");
  }
  if (input.customerId && input.customerId !== current.customerId) {
    await assertCustomerAccess(actor, input.customerId, true);
  }
  if (input.leadId !== undefined) await assertLeadLink(actor, input.customerId ?? current.customerId, input.leadId);

  const nextLines: QuotationLineInput[] =
    input.lineItems ??
    current.lineItems.map((line) => ({
      id: line.id,
      productId: line.productId,
      quantity: num(line.quantity),
      unitPrice: num(line.unitPrice),
      discountPercent: num(line.discountPercent),
      description: line.description,
    }));

  const totals = await computeTotals(nextLines, input.discountPercent ?? num(current.discountPercent));
  const approval = await approvalNeeded(totals);
  const pricesChanged =
    totals.discountPercent !== num(current.discountPercent) ||
    totals.lines.length !== current.lineItems.length ||
    totals.lines.some((line, index) => {
      const previous = current.lineItems[index];
      if (!previous) return true;
      return (
        previous.productId !== line.productId ||
        num(previous.quantity) !== line.quantity ||
        num(previous.unitPrice) !== line.unitPrice ||
        num(previous.discountPercent) !== line.discountPercent
      );
    });

  const stillCovered =
    !pricesChanged ||
    (current.approvedAt != null &&
      current.approvedDiscountPercent != null &&
      totals.maxDiscountPercent <= num(current.approvedDiscountPercent) + 0.001);

  await prisma.$transaction(async (tx) => {
    const nextVersion = pricesChanged ? current.currentVersion + 1 : current.currentVersion;
    let versionId: string | null = null;

    if (pricesChanged) {
      const version = await writeVersion(tx, {
        quotationId: current.id,
        versionNumber: nextVersion,
        status: QuotationStatus.DRAFT,
        createdById: actor.id,
        snapshot: snapshotOf(totals, QuotationStatus.DRAFT),
        notes: "Draft price revision",
      });
      versionId = version.id;

      const previousByKey = new Map(current.lineItems.map((line) => [lineKey(line), line]));
      for (const line of totals.lines) {
        const previous = previousByKey.get(lineKey(line));
        const fields: { fieldName: string; oldValue: string | null; newValue: string }[] = [
          { fieldName: "unitPrice", oldValue: previous ? previous.unitPrice.toString() : null, newValue: String(line.unitPrice) },
          {
            fieldName: "discountPercent",
            oldValue: previous ? previous.discountPercent.toString() : null,
            newValue: String(line.discountPercent),
          },
          { fieldName: "quantity", oldValue: previous ? previous.quantity.toString() : null, newValue: String(line.quantity) },
        ];
        for (const field of fields) {
          if (field.oldValue === field.newValue) continue;
          await writeRevision(tx, {
            quotationId: current.id,
            quotationVersionId: version.id,
            lineItemId: previous?.id,
            fieldName: field.fieldName,
            oldValue: field.oldValue,
            newValue: field.newValue,
            reason: "Draft revision",
            changedById: actor.id,
          });
        }
      }
      if (num(current.discountPercent) !== totals.discountPercent) {
        await writeRevision(tx, {
          quotationId: current.id,
          quotationVersionId: version.id,
          fieldName: "discountPercent",
          oldValue: current.discountPercent.toString(),
          newValue: String(totals.discountPercent),
          reason: "Draft overall discount revision",
          changedById: actor.id,
        });
      }
      if (num(current.totalAmount) !== totals.totalAmount) {
        await writeRevision(tx, {
          quotationId: current.id,
          quotationVersionId: version.id,
          fieldName: "totalAmount",
          oldValue: current.totalAmount.toString(),
          newValue: String(totals.totalAmount),
          reason: "Draft total revision",
          changedById: actor.id,
        });
      }

      const existing = current.lineItems;
      for (let index = 0; index < totals.lines.length; index += 1) {
        const line = totals.lines[index];
        const previous = existing[index];
        const data = {
          productId: line.productId,
          description: line.description,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          discountPercent: line.discountPercent,
          discountAmount: line.discountAmount,
          lineTotal: line.lineTotal,
          sortOrder: line.sortOrder,
          isActive: true,
        };
        if (previous) {
          await tx.quotationLineItem.update({ where: { id: previous.id }, data });
        } else {
          await tx.quotationLineItem.create({ data: { ...data, quotationId: current.id } });
        }
      }
      for (let index = totals.lines.length; index < existing.length; index += 1) {
        await tx.quotationLineItem.update({
          where: { id: existing[index].id },
          data: { isActive: false },
        });
      }
    }

    const validUntil = parseDate(input.validUntil);
    await tx.quotation.update({
      where: { id: current.id },
      data: {
        customerId: input.customerId ?? current.customerId,
        leadId: input.leadId === undefined ? current.leadId : input.leadId,
        validUntil: validUntil === undefined ? current.validUntil : validUntil,
        paymentTerms: input.paymentTerms === undefined ? current.paymentTerms : input.paymentTerms,
        deliveryTerms: input.deliveryTerms === undefined ? current.deliveryTerms : input.deliveryTerms,
        notes: input.notes === undefined ? current.notes : input.notes,
        currency: input.currency ?? current.currency,
        discountPercent: totals.discountPercent,
        maxDiscountPercent: totals.maxDiscountPercent,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        currentVersion: nextVersion,
        requiresApproval: approval.required,
        approvalRuleKey: approval.required ? DISCOUNT_APPROVAL_RULE_KEY : null,
        ...(pricesChanged && !stillCovered
          ? { approvedAt: null, approverId: null, approvedDiscountPercent: null, approvalComment: null }
          : {}),
        ...(pricesChanged && approval.required && !stillCovered ? { status: QuotationStatus.DRAFT } : {}),
      },
    });
    void versionId;
  });

  return getQuotation(actor, id);
}

export async function submitForApproval(actor: Actor, id: string) {
  if (!canWrite(actor.role)) throw new AppError(403, "You cannot submit quotations for approval");
  const quotation = await assertQuotationAccess(actor, id);
  if (quotation.status !== QuotationStatus.DRAFT && quotation.status !== QuotationStatus.NEGOTIATING) {
    throw new AppError(409, "Only a draft or negotiating quotation can be submitted for approval");
  }
  if (!quotation.requiresApproval) throw new AppError(409, "This quotation does not need discount approval");
  if (approvalCovers(quotation)) throw new AppError(409, "The current discount is already approved");

  await prisma.quotation.update({
    where: { id },
    data: { status: QuotationStatus.PENDING_APPROVAL, submittedForApprovalAt: new Date() },
  });
  await safeNotify(() =>
    notifyRoles(
      ["SALES_HEAD", "DIRECTOR_MANAGEMENT", "SUPER_ADMIN"],
      "QUOTATION_NEEDS_APPROVAL",
      "Quotation needs approval",
      `${quotation.quotationNumber} is waiting for discount approval`,
      { entityType: "QUOTATION", entityId: id },
      actor.id,
    ),
  );
  return getQuotation(actor, id);
}

export async function decideApproval(
  actor: Actor,
  id: string,
  decision: ApprovalDecision,
  comment?: string,
) {
  if (!isApprover(actor.role)) {
    throw new AppError(403, "Only a Sales Head or Director can approve a discount above the threshold");
  }
  const quotation = await assertQuotationAccess(actor, id);
  if (quotation.status !== QuotationStatus.PENDING_APPROVAL) {
    throw new AppError(409, "This quotation is not waiting for discount approval");
  }
  if (actor.id === quotation.createdById) {
    throw new AppError(403, "You cannot approve your own quotation");
  }
  if (actor.role === Role.SALES_EXECUTIVE) {
    throw new AppError(403, "A Sales Executive cannot approve a discount above the threshold");
  }

  const threshold = await getDiscountApprovalThreshold();
  const maxLine = quotation.lineItems.reduce((max, line) => Math.max(max, num(line.discountPercent)), 0);
  const returnStatus = quotation.sentAt ? QuotationStatus.NEGOTIATING : QuotationStatus.DRAFT;

  await prisma.$transaction(async (tx) => {
    await tx.quotationApproval.create({
      data: {
        quotationId: id,
        actorId: actor.id,
        decision,
        discountPercent: quotation.discountPercent,
        maxLineDiscountPercent: maxLine,
        thresholdPercent: threshold,
        comment: comment ?? null,
      },
    });

    if (decision === ApprovalDecision.APPROVED) {
      await tx.quotation.update({
        where: { id },
        data: {
          status: returnStatus,
          approverId: actor.id,
          approvedAt: new Date(),
          approvedDiscountPercent: quotation.maxDiscountPercent,
          approvalComment: comment ?? null,
        },
      });
    } else {
      await tx.quotation.update({
        where: { id },
        data: {
          status: returnStatus,
          approverId: null,
          approvedAt: null,
          approvedDiscountPercent: null,
          approvalComment: comment ?? null,
        },
      });
    }
  });

  await safeNotify(() =>
    notifyUsers(
      [quotation.createdById],
      decision === ApprovalDecision.APPROVED ? "QUOTATION_APPROVED" : "QUOTATION_REJECTED",
      decision === ApprovalDecision.APPROVED ? "Quotation approved" : "Quotation rejected",
      `${quotation.quotationNumber} was ${decision === ApprovalDecision.APPROVED ? "approved" : "rejected"}`,
      { entityType: "QUOTATION", entityId: id },
    ),
  );

  return getQuotation(actor, id);
}

export async function sendQuotation(actor: Actor, id: string) {
  if (!canWrite(actor.role)) throw new AppError(403, "You cannot send quotations");
  const quotation = await assertQuotationAccess(actor, id);
  if (quotation.status !== QuotationStatus.DRAFT) throw new AppError(409, "Only a draft quotation can be sent");
  if (!quotation.lineItems.length) throw new AppError(400, "Add at least one line item before sending");
  if (quotation.validUntil && quotation.validUntil.getTime() < Date.now()) {
    throw new AppError(409, "Update the validity date before sending an expired quotation");
  }
  if (quotation.requiresApproval && !approvalCovers(quotation)) {
    throw new AppError(409, "Discount approval is required before this quotation can be sent");
  }

  const sent = await prisma.quotation.updateMany({
    where: { id, status: QuotationStatus.DRAFT },
    data: { status: QuotationStatus.SENT, sentAt: new Date() },
  });
  if (sent.count === 0) throw new AppError(409, "Only a draft quotation can be sent");
  return getQuotation(actor, id);
}

function applyOverallTotal(
  lines: { id: string; productId: string; quantity: number; unitPrice: number; discountPercent: number; description: string }[],
  currentTotal: number,
  proposedTotal: number,
) {
  if (!(proposedTotal > 0)) throw new AppError(400, "Proposed total must be greater than zero");
  if (!(currentTotal > 0)) throw new AppError(400, "Current quotation total must be greater than zero");
  const factor = proposedTotal / currentTotal;
  return lines.map((line) => ({
    ...line,
    unitPrice: money(line.unitPrice * factor),
  }));
}

export async function submitCounterOffer(actor: Actor, id: string, input: CounterOfferInput) {
  const quotation = await assertQuotationAccess(actor, id);
  const customerActor = actor.role === Role.CUSTOMER_DEALER;
  if (!customerActor && !canWrite(actor.role)) throw new AppError(403, "You cannot record a counter-offer");
  if (customerActor && quotation.customerId !== actor.customerId) throw new AppError(404, "Quotation not found");

  const negotiable: QuotationStatus[] = [QuotationStatus.SENT, QuotationStatus.NEGOTIATING, QuotationStatus.APPROVED];
  if (!negotiable.includes(quotation.status)) {
    throw new AppError(409, "A counter-offer can be submitted only on a sent, negotiating, or approved quotation");
  }

  const hasLines = Boolean(input.lines?.length);
  const hasOverall = input.overallProposedTotal != null || input.overallDiscountPercent != null;
  if (!hasLines && !hasOverall) {
    throw new AppError(400, "Provide a proposed price per line or an overall offer");
  }

  let working = quotation.lineItems.map((line) => ({
    id: line.id,
    productId: line.productId,
    quantity: num(line.quantity),
    unitPrice: num(line.unitPrice),
    discountPercent: num(line.discountPercent),
    description: line.description,
  }));
  let headerDiscount = num(quotation.discountPercent);

  if (input.lines?.length) {
    const byId = new Map(working.map((line) => [line.id, line]));
    for (const proposal of input.lines) {
      const line = byId.get(proposal.lineItemId);
      if (!line) throw new AppError(400, "Counter-offer line does not belong to this quotation");
      if (proposal.proposedUnitPrice != null) {
        if (proposal.proposedUnitPrice < 0) throw new AppError(400, "Proposed unit price cannot be negative");
        line.unitPrice = money(proposal.proposedUnitPrice);
      }
      if (proposal.proposedDiscountPercent != null) {
        if (proposal.proposedDiscountPercent < 0 || proposal.proposedDiscountPercent > 100) {
          throw new AppError(400, "Proposed discount must be between 0 and 100");
        }
        line.discountPercent = money(proposal.proposedDiscountPercent);
      }
    }
    working = [...byId.values()];
  }

  if (input.overallDiscountPercent != null) {
    if (input.overallDiscountPercent < 0 || input.overallDiscountPercent > 100) {
      throw new AppError(400, "Overall discount must be between 0 and 100");
    }
    headerDiscount = money(input.overallDiscountPercent);
  }

  if (input.overallProposedTotal != null && !input.lines?.length) {
    working = applyOverallTotal(working, num(quotation.totalAmount), input.overallProposedTotal);
  } else if (input.overallProposedTotal != null && input.lines?.length) {
    const preview = await computeTotals(working, headerDiscount);
    working = applyOverallTotal(working, preview.totalAmount, input.overallProposedTotal);
  }

  const totals = await computeTotals(working, headerDiscount);
  const approval = await approvalNeeded(totals);
  const covered =
    quotation.approvedAt != null &&
    quotation.approvedDiscountPercent != null &&
    totals.maxDiscountPercent <= num(quotation.approvedDiscountPercent) + 0.001;

  await prisma.$transaction(async (tx) => {
    const offer = await tx.quotationCounterOffer.create({
      data: {
        quotationId: id,
        submittedById: actor.id,
        onBehalfOfCustomer: customerActor ? false : input.onBehalfOfCustomer !== false,
        overallProposedTotal: input.overallProposedTotal ?? null,
        overallDiscountPercent: input.overallDiscountPercent ?? null,
        note: input.note ?? null,
        status: CounterOfferStatus.APPLIED,
        lines: {
          create: (input.lines ?? []).map((line) => ({
            lineItemId: line.lineItemId,
            proposedUnitPrice: line.proposedUnitPrice ?? null,
            proposedDiscountPercent: line.proposedDiscountPercent ?? null,
          })),
        },
      },
    });

    const nextVersion = quotation.currentVersion + 1;
    const version = await writeVersion(tx, {
      quotationId: id,
      versionNumber: nextVersion,
      status: QuotationStatus.NEGOTIATING,
      createdById: actor.id,
      snapshot: snapshotOf(totals, QuotationStatus.NEGOTIATING),
      notes: input.note || "Counter-offer",
    });

    for (const previous of quotation.lineItems) {
      const next = totals.lines[previous.sortOrder];
      if (!next) continue;
      if (num(previous.unitPrice) !== next.unitPrice) {
        await writeRevision(tx, {
          quotationId: id,
          quotationVersionId: version.id,
          lineItemId: previous.id,
          fieldName: "unitPrice",
          oldValue: previous.unitPrice.toString(),
          newValue: String(next.unitPrice),
          reason: input.note || `Counter-offer ${offer.id}`,
          changedById: actor.id,
        });
      }
      if (num(previous.discountPercent) !== next.discountPercent) {
        await writeRevision(tx, {
          quotationId: id,
          quotationVersionId: version.id,
          lineItemId: previous.id,
          fieldName: "discountPercent",
          oldValue: previous.discountPercent.toString(),
          newValue: String(next.discountPercent),
          reason: input.note || `Counter-offer ${offer.id}`,
          changedById: actor.id,
        });
      }
      await tx.quotationLineItem.update({
        where: { id: previous.id },
        data: {
          unitPrice: next.unitPrice,
          discountPercent: next.discountPercent,
          discountAmount: next.discountAmount,
          lineTotal: next.lineTotal,
        },
      });
    }

    if (num(quotation.discountPercent) !== totals.discountPercent) {
      await writeRevision(tx, {
        quotationId: id,
        quotationVersionId: version.id,
        fieldName: "discountPercent",
        oldValue: quotation.discountPercent.toString(),
        newValue: String(totals.discountPercent),
        reason: input.note || "Counter-offer overall discount",
        changedById: actor.id,
      });
    }

    await writeRevision(tx, {
      quotationId: id,
      quotationVersionId: version.id,
      fieldName: "totalAmount",
      oldValue: quotation.totalAmount.toString(),
      newValue: String(totals.totalAmount),
      reason: input.note || "Counter-offer total",
      changedById: actor.id,
    });

    await tx.quotation.update({
      where: { id },
      data: {
        status: QuotationStatus.NEGOTIATING,
        currentVersion: nextVersion,
        discountPercent: totals.discountPercent,
        maxDiscountPercent: totals.maxDiscountPercent,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        requiresApproval: approval.required,
        approvalRuleKey: approval.required ? DISCOUNT_APPROVAL_RULE_KEY : null,
        ...(approval.required && !covered
          ? { approvedAt: null, approverId: null, approvedDiscountPercent: null }
          : {}),
      },
    });
  });

  await safeNotify(() =>
    notifyUsers(
      [quotation.createdById],
      "COUNTER_OFFER_RECEIVED",
      "Counter-offer received",
      `${quotation.quotationNumber} has a new counter-offer`,
      { entityType: "QUOTATION", entityId: id },
    ),
  );

  return getQuotation(actor, id);
}

export async function markNegotiatedApproved(actor: Actor, id: string) {
  if (!canWrite(actor.role)) throw new AppError(403, "You cannot approve negotiated terms");
  const quotation = await assertQuotationAccess(actor, id);
  if (quotation.status !== QuotationStatus.NEGOTIATING) {
    throw new AppError(409, "Only a negotiating quotation can be marked approved");
  }
  if (quotation.requiresApproval && !approvalCovers(quotation)) {
    throw new AppError(409, "Discount approval is required before negotiated terms can be approved");
  }
  await prisma.quotation.update({ where: { id }, data: { status: QuotationStatus.APPROVED } });
  return getQuotation(actor, id);
}

export async function acceptQuotation(actor: Actor, id: string) {
  const quotation = await assertQuotationAccess(actor, id);
  const customerActor = actor.role === Role.CUSTOMER_DEALER;
  if (!customerActor && !canWrite(actor.role)) throw new AppError(403, "You cannot accept this quotation");
  const allowed: QuotationStatus[] = [QuotationStatus.SENT, QuotationStatus.NEGOTIATING, QuotationStatus.APPROVED];
  if (!allowed.includes(quotation.status)) throw new AppError(409, "This quotation cannot be accepted in its current status");
  if (quotation.requiresApproval && !approvalCovers(quotation)) {
    throw new AppError(409, "Discount approval is required before this quotation can be accepted");
  }
  await prisma.quotation.update({ where: { id }, data: { status: QuotationStatus.ACCEPTED } });
  return getQuotation(actor, id);
}

export async function rejectQuotation(actor: Actor, id: string, reason?: string) {
  const quotation = await assertQuotationAccess(actor, id);
  const customerActor = actor.role === Role.CUSTOMER_DEALER;
  if (!customerActor && !canWrite(actor.role)) throw new AppError(403, "You cannot reject this quotation");
  const allowed: QuotationStatus[] = [QuotationStatus.SENT, QuotationStatus.NEGOTIATING, QuotationStatus.APPROVED];
  if (!allowed.includes(quotation.status)) throw new AppError(409, "This quotation cannot be rejected in its current status");

  await prisma.$transaction(async (tx) => {
    const nextVersion = quotation.currentVersion + 1;
    const version = await writeVersion(tx, {
      quotationId: id,
      versionNumber: nextVersion,
      status: QuotationStatus.REJECTED,
      createdById: actor.id,
      snapshot: {
        status: QuotationStatus.REJECTED,
        totalAmount: quotation.totalAmount.toString(),
        reason: reason ?? null,
      },
      notes: reason || "Quotation rejected",
    });
    await writeRevision(tx, {
      quotationId: id,
      quotationVersionId: version.id,
      fieldName: "status",
      oldValue: quotation.status,
      newValue: QuotationStatus.REJECTED,
      reason: reason || "Quotation rejected",
      changedById: actor.id,
    });
    await tx.quotation.update({
      where: { id },
      data: { status: QuotationStatus.REJECTED, currentVersion: nextVersion },
    });
  });

  return getQuotation(actor, id);
}

export async function generateQuotationPdf(actor: Actor, id: string) {
  const quotation = await assertQuotationAccess(actor, id);
  if (actor.role === Role.CUSTOMER_DEALER && quotation.status === QuotationStatus.DRAFT) {
    throw new AppError(404, "Quotation not found");
  }

  const buffer = await buildQuotationPdf({
    quotationNumber: quotation.quotationNumber,
    version: quotation.currentVersion,
    issuedAt: quotation.pdfGeneratedAt ?? new Date(),
    validUntil: quotation.validUntil,
    currency: quotation.currency,
    paymentTerms: quotation.paymentTerms,
    deliveryTerms: quotation.deliveryTerms,
    notes: quotation.notes,
    discountPercent: num(quotation.discountPercent),
    subtotal: num(quotation.subtotal),
    discountAmount: num(quotation.discountAmount),
    taxAmount: num(quotation.taxAmount),
    totalAmount: num(quotation.totalAmount),
    customer: quotation.customer,
    lines: quotation.lineItems.map((line) => ({
      name: line.product.name,
      spec: productSpec(line.product),
      quantity: num(line.quantity),
      unit: line.product.unit,
      unitPrice: num(line.unitPrice),
      discountPercent: num(line.discountPercent),
      lineTotal: num(line.lineTotal),
    })),
  });

  const stored = await storeFile({
    folder: "quotations",
    originalName: `${quotation.quotationNumber}.pdf`,
    mimeType: "application/pdf",
    body: buffer,
  });

  await prisma.storedFile.create({
    data: {
      storageKey: stored.key,
      url: stored.url,
      bucket: stored.bucket,
      mimeType: "application/pdf",
      sizeBytes: buffer.length,
      uploadedById: actor.id,
    },
  });

  await prisma.quotation.update({
    where: { id },
    data: {
      pdfUrl: stored.url,
      pdfStorageKey: stored.key,
      pdfGeneratedAt: new Date(),
    },
  });

  return getQuotation(actor, id);
}

/**
 * Records a price change as an insert-only revision and a new version snapshot.
 * Callers must use this helper instead of overwriting price history.
 */
export async function appendQuotationPriceChange(params: {
  quotationId: string;
  lineItemId?: string;
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  reason?: string;
  changedById: string;
  nextStatus?: QuotationStatus;
}) {
  return prisma.$transaction(async (tx) => {
    const quotation = await tx.quotation.findUnique({
      where: { id: params.quotationId },
      include: { lineItems: true },
    });
    if (!quotation) throw new AppError(404, "Quotation not found");

    const threshold = await getDiscountApprovalThreshold();
    const requiresApproval = Number(quotation.discountPercent) > threshold || Number(quotation.maxDiscountPercent) > threshold;
    const nextVersion = quotation.currentVersion + 1;

    const version = await tx.quotationVersion.create({
      data: {
        quotationId: quotation.id,
        versionNumber: nextVersion,
        status: params.nextStatus ?? quotation.status,
        createdById: params.changedById,
        snapshot: {
          discountPercent: quotation.discountPercent.toString(),
          subtotal: quotation.subtotal.toString(),
          discountAmount: quotation.discountAmount.toString(),
          taxAmount: quotation.taxAmount.toString(),
          totalAmount: quotation.totalAmount.toString(),
          lineItems: quotation.lineItems.map((line) => ({
            id: line.id,
            productId: line.productId,
            quantity: line.quantity.toString(),
            unitPrice: line.unitPrice.toString(),
            discountPercent: line.discountPercent.toString(),
            lineTotal: line.lineTotal.toString(),
          })),
          change: {
            fieldName: params.fieldName,
            oldValue: params.oldValue,
            newValue: params.newValue,
          },
        } satisfies Prisma.InputJsonValue,
      },
    });

    const revision = await tx.quotationRevision.create({
      data: {
        quotationId: quotation.id,
        quotationVersionId: version.id,
        lineItemId: params.lineItemId,
        fieldName: params.fieldName,
        oldValue: params.oldValue,
        newValue: params.newValue,
        reason: params.reason,
        changedById: params.changedById,
      },
    });

    await tx.quotation.update({
      where: { id: quotation.id },
      data: {
        currentVersion: nextVersion,
        requiresApproval,
        approvalRuleKey: requiresApproval ? DISCOUNT_APPROVAL_RULE_KEY : null,
        status: params.nextStatus ?? quotation.status,
      },
    });

    return { version, revision, requiresApproval };
  });
}
