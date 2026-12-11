import { CustomerType, Prisma, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";
import { Actor, assertCustomerAccess, customerScope, primaryTerritoryId } from "../middleware/scope";

const customerInclude = {
  contacts: { orderBy: { isPrimary: "desc" as const } },
  assignedSalesperson: { select: { id: true, firstName: true, lastName: true, email: true } },
  territory: { select: { id: true, name: true, code: true, region: true } },
} satisfies Prisma.CustomerInclude;

function serializeCustomer(customer: Prisma.CustomerGetPayload<{ include: typeof customerInclude }>) {
  return {
    id: customer.id,
    companyName: customer.companyName,
    legalName: customer.legalName,
    type: customer.type,
    taxId: customer.taxId,
    email: customer.email,
    phone: customer.phone,
    addressLine1: customer.addressLine1,
    addressLine2: customer.addressLine2,
    city: customer.city,
    state: customer.state,
    postalCode: customer.postalCode,
    country: customer.country,
    requirementNotes: customer.requirementNotes,
    isActive: customer.isActive,
    assignedSalesperson: customer.assignedSalesperson,
    territory: customer.territory,
    contacts: customer.contacts,
    createdAt: customer.createdAt,
    updatedAt: customer.updatedAt,
  };
}

export interface CustomerWriteInput {
  companyName: string;
  legalName?: string | null;
  type?: CustomerType;
  taxId?: string | null;
  email?: string | null;
  phone?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string;
  assignedSalespersonId?: string | null;
  territoryId?: string | null;
  requirementNotes?: string | null;
  isActive?: boolean;
  contacts?: {
    name: string;
    designation?: string | null;
    email?: string | null;
    phone?: string | null;
    isPrimary?: boolean;
  }[];
}

export async function listCustomers(
  actor: Actor,
  query: { q?: string; type?: CustomerType; territoryId?: string; assignedSalespersonId?: string; includeInactive?: boolean },
) {
  const scope = await customerScope(actor);
  const where: Prisma.CustomerWhereInput = {
    AND: [
      scope,
      query.includeInactive ? {} : { isActive: true },
      query.type ? { type: query.type } : {},
      query.territoryId ? { territoryId: query.territoryId } : {},
      query.assignedSalespersonId ? { assignedSalespersonId: query.assignedSalespersonId } : {},
      query.q
        ? {
            OR: [
              { companyName: { contains: query.q, mode: "insensitive" } },
              { email: { contains: query.q, mode: "insensitive" } },
              { phone: { contains: query.q, mode: "insensitive" } },
              { city: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  const rows = await prisma.customer.findMany({
    where,
    include: customerInclude,
    orderBy: { companyName: "asc" },
    take: 200,
  });
  return rows.map(serializeCustomer);
}

export async function getCustomer(actor: Actor, id: string) {
  await assertCustomerAccess(actor, id);
  const customer = await prisma.customer.findUnique({ where: { id }, include: customerInclude });
  if (!customer) throw new AppError(404, "Customer not found");
  return serializeCustomer(customer);
}

export async function getCustomerHistory(actor: Actor, id: string) {
  await assertCustomerAccess(actor, id);
  const [enquiries, leads, visits] = await Promise.all([
    prisma.enquiry.findMany({
      where: { customerId: id },
      orderBy: { createdAt: "desc" },
      include: {
        products: { include: { product: { select: { id: true, sku: true, name: true } } } },
        lead: { select: { id: true, leadNumber: true, status: true } },
      },
    }),
    prisma.lead.findMany({
      where: { customerId: id },
      orderBy: { createdAt: "desc" },
      include: {
        assignedSalesperson: { select: { id: true, firstName: true, lastName: true } },
        territory: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.visit.findMany({
      where: { customerId: id },
      orderBy: { createdAt: "desc" },
      include: { salesperson: { select: { id: true, firstName: true, lastName: true } } },
    }),
  ]);

  return {
    enquiries: enquiries.map((enquiry) => ({
      id: enquiry.id,
      enquiryNumber: enquiry.enquiryNumber,
      status: enquiry.status,
      source: enquiry.source,
      message: enquiry.message,
      createdAt: enquiry.createdAt,
      lead: enquiry.lead,
      products: enquiry.products.map((item) => ({
        product: item.product,
        quantity: item.quantity == null ? null : Number(item.quantity),
      })),
    })),
    leads: leads.map((lead) => ({
      id: lead.id,
      leadNumber: lead.leadNumber,
      status: lead.status,
      source: lead.source,
      title: lead.title,
      assignedSalesperson: lead.assignedSalesperson,
      territory: lead.territory,
      createdAt: lead.createdAt,
    })),
    visits: visits.map((visit) => ({
      id: visit.id,
      status: visit.status,
      checkInAt: visit.checkInAt,
      checkOutAt: visit.checkOutAt,
      outcome: visit.outcome,
      meetingReportNotes: visit.meetingReportNotes,
      salesperson: visit.salesperson,
    })),
  };
}

async function assertAssignableSalesperson(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) throw new AppError(400, "Assigned salesperson was not found");
  if (user.role !== Role.SALES_EXECUTIVE && user.role !== Role.REGIONAL_SALES_MANAGER) {
    throw new AppError(400, "Customers can be assigned to a sales executive or regional manager");
  }
}

export async function createCustomer(actor: Actor, input: CustomerWriteInput) {
  if (input.assignedSalespersonId) await assertAssignableSalesperson(input.assignedSalespersonId);

  const assignedSalespersonId =
    input.assignedSalespersonId ?? (actor.role === Role.SALES_EXECUTIVE ? actor.id : null);
  const territoryId = input.territoryId ?? (await primaryTerritoryId(assignedSalespersonId ?? actor.id));

  if (actor.role === Role.REGIONAL_SALES_MANAGER && territoryId) {
    const allowed = await prisma.territoryAssignment.findFirst({
      where: { userId: actor.id, territoryId },
    });
    if (!allowed) throw new AppError(403, "You can only create customers in your territory");
  }

  const customer = await prisma.customer.create({
    data: {
      companyName: input.companyName.trim(),
      legalName: input.legalName ?? null,
      type: input.type ?? CustomerType.CUSTOMER,
      taxId: input.taxId ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
      addressLine1: input.addressLine1 ?? null,
      addressLine2: input.addressLine2 ?? null,
      city: input.city ?? null,
      state: input.state ?? null,
      postalCode: input.postalCode ?? null,
      country: input.country ?? "IN",
      assignedSalespersonId,
      territoryId,
      requirementNotes: input.requirementNotes ?? null,
      contacts: input.contacts
        ? {
            create: input.contacts.map((contact, index) => ({
              name: contact.name,
              designation: contact.designation ?? null,
              email: contact.email ?? null,
              phone: contact.phone ?? null,
              isPrimary: contact.isPrimary ?? index === 0,
            })),
          }
        : undefined,
    },
    include: customerInclude,
  });

  return serializeCustomer(customer);
}

export async function updateCustomer(actor: Actor, id: string, input: Partial<CustomerWriteInput>) {
  await assertCustomerAccess(actor, id, true);
  if (input.assignedSalespersonId) await assertAssignableSalesperson(input.assignedSalespersonId);

  if (actor.role === Role.SALES_EXECUTIVE && input.assignedSalespersonId && input.assignedSalespersonId !== actor.id) {
    throw new AppError(403, "Sales executives cannot reassign customers to another salesperson");
  }

  await prisma.customer.update({
    where: { id },
    data: {
      companyName: input.companyName?.trim(),
      legalName: input.legalName,
      type: input.type,
      taxId: input.taxId,
      email: input.email,
      phone: input.phone,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      country: input.country,
      assignedSalespersonId: input.assignedSalespersonId,
      territoryId: input.territoryId,
      requirementNotes: input.requirementNotes,
      isActive: input.isActive,
    },
  });

  if (input.contacts) {
    await prisma.customerContact.deleteMany({ where: { customerId: id } });
    if (input.contacts.length) {
      await prisma.customerContact.createMany({
        data: input.contacts.map((contact, index) => ({
          customerId: id,
          name: contact.name,
          designation: contact.designation ?? null,
          email: contact.email ?? null,
          phone: contact.phone ?? null,
          isPrimary: contact.isPrimary ?? index === 0,
        })),
      });
    }
  }

  return getCustomer(actor, id);
}

export async function deactivateCustomer(actor: Actor, id: string) {
  await assertCustomerAccess(actor, id, true);
  await prisma.customer.update({ where: { id }, data: { isActive: false } });
  return getCustomer(actor, id);
}
