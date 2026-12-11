import { EnquirySource, EnquiryStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";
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
  products: { productId: string; quantity?: number; unit?: string; notes?: string }[];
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
      message: input.message.trim(),
      products: {
        create: input.products.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unit: item.unit,
          notes: item.notes,
        })),
      },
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
