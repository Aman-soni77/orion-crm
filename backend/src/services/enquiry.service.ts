import { EnquirySource, EnquiryStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";
import { breakingForceKey, coresFromColumns, gradesFromColumns, type SpecColumn } from "../lib/specColumns";
import { notifyRoles, notifyUsers, safeNotify } from "./notification.service";

function enquiryNumber(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `ENQ-${stamp}-${suffix}`;
}

const enquiryInclude = {
  products: {
    include: {
      product: { select: { id: true, sku: true, name: true, slug: true, segment: true } },
    },
  },
  customer: { select: { id: true, companyName: true, type: true } },
  lead: { select: { id: true, leadNumber: true, status: true } },
} satisfies Prisma.EnquiryInclude;

function serializeEnquiry(enquiry: Prisma.EnquiryGetPayload<{ include: typeof enquiryInclude }>) {
  return {
    id: enquiry.id,
    enquiryNumber: enquiry.enquiryNumber,
    status: enquiry.status,
    source: enquiry.source,
    message: enquiry.message,
    customer: enquiry.customer,
    guest: enquiry.customerId
      ? null
      : {
          name: enquiry.guestName,
          email: enquiry.guestEmail,
          phone: enquiry.guestPhone,
          company: enquiry.guestCompany,
        },
    products: enquiry.products.map((item) => ({
      product: item.product,
      quantity: item.quantity == null ? null : Number(item.quantity),
      unit: item.unit,
      notes: item.notes,
    })),
    lead: enquiry.lead,
    createdAt: enquiry.createdAt,
    updatedAt: enquiry.updatedAt,
  };
}

export interface EnquiryCreateInput {
  message: string;
  source?: EnquirySource;
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
  guestCompany?: string;
  products: {
    productId: string;
    quantity?: number;
    unit?: string;
    notes?: string;
    diameterMm?: number;
    grade?: string;
    coreType?: string;
    pieces?: number;
    application?: string;
    delivery?: string;
  }[];
}

function asColumns(value: Prisma.JsonValue | null): SpecColumn[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const record = item as Record<string, Prisma.JsonValue>;
    if (typeof record.key !== "string" || typeof record.label !== "string") return [];
    const role = record.role === "diameter" || record.role === "mass" || record.role === "breakingForce" ? record.role : "mass";
    return [{
      key: record.key,
      label: record.label,
      unit: typeof record.unit === "string" ? record.unit : null,
      role,
      grade: typeof record.grade === "string" ? record.grade : undefined,
      core: typeof record.core === "string" ? record.core : undefined,
    }];
  });
}

async function specificationNotes(item: EnquiryCreateInput["products"][number]): Promise<string> {
  const product = await prisma.product.findUnique({
    where: { id: item.productId },
    include: { specRows: { orderBy: { sortOrder: "asc" } } },
  });
  if (!product || product.specRows.length === 0) return item.notes?.trim() ?? "";

  const columns = asColumns(product.specColumns);
  const grades = gradesFromColumns(columns);
  const cores = coresFromColumns(columns);
  if (item.diameterMm == null) throw new AppError(400, "Select a rope diameter");
  const row = product.specRows.find((candidate) => Number(candidate.diameterMm) === item.diameterMm);
  if (!row) throw new AppError(400, "That diameter is not published for this construction");
  if (grades.length && !item.grade) throw new AppError(400, "Select a tensile grade");
  if (cores.length && !item.coreType) throw new AppError(400, "Select a core type");
  if (item.grade) {
    const key = breakingForceKey(columns, item.grade, cores.length ? item.coreType : null);
    const values = row.values as Record<string, unknown>;
    if (!key || typeof values[key] !== "number") {
      throw new AppError(400, "That grade and core combination is not published for this diameter");
    }
  }
  if (item.quantity == null || item.quantity <= 0) throw new AppError(400, "Enter the length in metres");

  const lines = [
    `Diameter: ${item.diameterMm} mm`,
    item.grade ? `Grade: ${item.grade}` : null,
    item.coreType ? `Core: ${item.coreType}` : null,
    `Length: ${item.quantity} m`,
    item.pieces ? `Quantity: ${item.pieces}` : null,
    item.application ? `Application: ${item.application}` : null,
    item.delivery ? `Delivery: ${item.delivery}` : null,
    item.notes?.trim() ? item.notes.trim() : null,
  ];
  return lines.filter(Boolean).join("\n");
}

export async function createEnquiry(
  input: EnquiryCreateInput,
  actor?: { id: string; role: Role; customerId: string | null },
) {
  if (!input.products.length) {
    throw new AppError(400, "Select at least one product");
  }

  const productIds = [...new Set(input.products.map((item) => item.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, status: "ACTIVE" },
    select: { id: true },
  });
  if (products.length !== productIds.length) {
    throw new AppError(400, "One or more products are unavailable");
  }

  const isCustomer = actor?.role === Role.CUSTOMER_DEALER;
  if (!actor || !isCustomer) {
    if (actor && actor.role !== Role.CUSTOMER_DEALER && input.source !== EnquirySource.FIELD) {
      // Staff may submit field enquiries on behalf of a customer or guest.
    }
    if (!actor) {
      if (!input.guestName?.trim() || !input.guestPhone?.trim()) {
        throw new AppError(400, "Guest enquiries require a name and phone number");
      }
      if (!input.guestEmail?.trim() && !input.guestPhone?.trim()) {
        throw new AppError(400, "Guest enquiries require an email or phone number");
      }
    }
  }

  if (isCustomer && !actor?.customerId) {
    throw new AppError(400, "This account is not linked to a customer record");
  }

  const staffField = Boolean(actor && actor.role !== Role.CUSTOMER_DEALER);
  if (staffField && !input.guestName && !actor?.customerId) {
    // Field staff can attach guest contact details when the buyer is not yet a customer record.
  }

  const lineItems = await Promise.all(
    input.products.map(async (item) => ({
      productId: item.productId,
      quantity: item.quantity,
      unit: item.unit ?? (item.diameterMm == null ? undefined : "metre"),
      notes: await specificationNotes(item),
    })),
  );
  const specificationText = lineItems.map((item) => item.notes).filter(Boolean).join("\n\n");
  const message = [input.message.trim(), specificationText].filter(Boolean).join("\n\n");
  if (message.trim().length < 5) {
    throw new AppError(400, "Describe the requirement");
  }

  const enquiry = await prisma.enquiry.create({
    data: {
      enquiryNumber: enquiryNumber(),
      customerId: isCustomer ? actor?.customerId : null,
      submittedById: actor?.id ?? null,
      guestName: isCustomer ? null : input.guestName?.trim() || null,
      guestEmail: isCustomer ? null : input.guestEmail?.trim().toLowerCase() || null,
      guestPhone: isCustomer ? null : input.guestPhone?.trim() || null,
      guestCompany: isCustomer ? null : input.guestCompany?.trim() || null,
      source: input.source ?? (staffField ? EnquirySource.FIELD : EnquirySource.APP),
      status: EnquiryStatus.NEW,
      message,
      products: { create: lineItems },
    },
    include: enquiryInclude,
  });

  await safeNotify(async () => {
    const customer = enquiry.customerId
      ? await prisma.customer.findUnique({ where: { id: enquiry.customerId }, select: { assignedSalespersonId: true } })
      : null;
    if (customer?.assignedSalespersonId) {
      await notifyUsers(
        [customer.assignedSalespersonId],
        "ENQUIRY_ASSIGNED",
        "New enquiry assigned",
        `${enquiry.enquiryNumber} was assigned to you`,
        { entityType: "ENQUIRY", entityId: enquiry.id },
      );
    }
    await notifyRoles(
      ["SALES_HEAD", "SUPER_ADMIN"],
      "ENQUIRY_ASSIGNED",
      "New enquiry received",
      `${enquiry.enquiryNumber} is waiting for review`,
      { entityType: "ENQUIRY", entityId: enquiry.id },
    );
  });

  return serializeEnquiry(enquiry);
}

export async function listEnquiries(actor: { id: string; role: Role; customerId: string | null }) {
  const where: Prisma.EnquiryWhereInput =
    actor.role === Role.CUSTOMER_DEALER
      ? { OR: [{ customerId: actor.customerId ?? "__none__" }, { submittedById: actor.id }] }
      : {};

  const rows = await prisma.enquiry.findMany({
    where,
    include: enquiryInclude,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return rows.map(serializeEnquiry);
}

export async function getEnquiry(id: string, actor: { id: string; role: Role; customerId: string | null }) {
  const enquiry = await prisma.enquiry.findUnique({ where: { id }, include: enquiryInclude });
  if (!enquiry) throw new AppError(404, "Enquiry not found");

  if (actor.role === Role.CUSTOMER_DEALER) {
    const owns = enquiry.submittedById === actor.id || enquiry.customerId === actor.customerId;
    if (!owns) throw new AppError(403, "You cannot view this enquiry");
  }

  return serializeEnquiry(enquiry);
}
