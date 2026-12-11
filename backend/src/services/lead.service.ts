import { CustomerType, EnquiryStatus, LeadSource, LeadStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";
import {
  Actor,
  assertCustomerAccess,
  assertLeadAccess,
  canAssignLeads,
  leadScope,
  primaryTerritoryId,
  territoryIdsFor,
} from "../middleware/scope";
import { createCustomer } from "./customer.service";
import { notifyUsers, safeNotify } from "./notification.service";

const leadInclude = {
  customer: { select: { id: true, companyName: true, type: true, city: true } },
  assignedSalesperson: { select: { id: true, firstName: true, lastName: true, email: true } },
  territory: { select: { id: true, name: true, code: true, region: true } },
  enquiry: { select: { id: true, enquiryNumber: true, status: true, source: true, message: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.LeadInclude;

function serializeLead(lead: Prisma.LeadGetPayload<{ include: typeof leadInclude }>) {
  return {
    id: lead.id,
    leadNumber: lead.leadNumber,
    status: lead.status,
    source: lead.source,
    title: lead.title,
    notes: lead.notes,
    lostReason: lead.lostReason,
    prospectName: lead.prospectName,
    prospectCompany: lead.prospectCompany,
    prospectPhone: lead.prospectPhone,
    prospectEmail: lead.prospectEmail,
    customer: lead.customer,
    assignedSalesperson: lead.assignedSalesperson,
    territory: lead.territory,
    enquiry: lead.enquiry,
    createdBy: lead.createdBy,
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
  };
}

function leadNumber(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `LED-${stamp}-${suffix}`;
}

const TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  NEW: [LeadStatus.ASSIGNED, LeadStatus.LOST],
  ASSIGNED: [LeadStatus.IN_PROGRESS, LeadStatus.ASSIGNED, LeadStatus.LOST],
  IN_PROGRESS: [LeadStatus.CONVERTED, LeadStatus.LOST],
  CONVERTED: [],
  LOST: [LeadStatus.IN_PROGRESS],
};

export async function listLeads(
  actor: Actor,
  query: { status?: LeadStatus; territoryId?: string; assignedSalespersonId?: string; mine?: boolean; q?: string },
) {
  const scope = await leadScope(actor);
  const where: Prisma.LeadWhereInput = {
    AND: [
      scope,
      query.status ? { status: query.status } : {},
      query.territoryId ? { territoryId: query.territoryId } : {},
      query.assignedSalespersonId ? { assignedSalespersonId: query.assignedSalespersonId } : {},
      query.mine ? { assignedSalespersonId: actor.id } : {},
      query.q
        ? {
            OR: [
              { leadNumber: { contains: query.q, mode: "insensitive" } },
              { title: { contains: query.q, mode: "insensitive" } },
              { prospectCompany: { contains: query.q, mode: "insensitive" } },
              { customer: { companyName: { contains: query.q, mode: "insensitive" } } },
            ],
          }
        : {},
    ],
  };

  const rows = await prisma.lead.findMany({
    where,
    include: leadInclude,
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  return rows.map(serializeLead);
}

export async function getLead(actor: Actor, id: string) {
  await assertLeadAccess(actor, id);
  const lead = await prisma.lead.findUnique({ where: { id }, include: leadInclude });
  if (!lead) throw new AppError(404, "Lead not found");
  return serializeLead(lead);
}

export interface FieldLeadInput {
  customerId?: string;
  title?: string;
  notes?: string;
  prospectName?: string;
  prospectCompany?: string;
  prospectPhone?: string;
  prospectEmail?: string;
  territoryId?: string;
  assignedSalespersonId?: string;
  createCustomer?: boolean;
}

export async function createFieldLead(actor: Actor, input: FieldLeadInput) {
  let customerId = input.customerId ?? null;
  if (customerId) await assertCustomerAccess(actor, customerId);

  if (!customerId && input.createCustomer !== false && input.prospectCompany) {
    const customer = await createCustomer(actor, {
      companyName: input.prospectCompany,
      type: CustomerType.CUSTOMER,
      phone: input.prospectPhone,
      email: input.prospectEmail,
      requirementNotes: input.notes,
      territoryId: input.territoryId,
      contacts: input.prospectName
        ? [{ name: input.prospectName, phone: input.prospectPhone, email: input.prospectEmail, isPrimary: true }]
        : undefined,
    });
    customerId = customer.id;
  }

  const assignedSalespersonId =
    input.assignedSalespersonId ?? (actor.role === Role.SALES_EXECUTIVE ? actor.id : null);
  const territoryId =
    input.territoryId ?? (await primaryTerritoryId(assignedSalespersonId ?? actor.id));

  if (actor.role === Role.REGIONAL_SALES_MANAGER && territoryId) {
    const allowed = await territoryIdsFor(actor.id);
    if (!allowed.includes(territoryId)) throw new AppError(403, "You can only create leads in your territory");
  }

  const status = assignedSalespersonId ? LeadStatus.ASSIGNED : LeadStatus.NEW;
  const lead = await prisma.lead.create({
    data: {
      leadNumber: leadNumber(),
      customerId,
      assignedSalespersonId,
      createdById: actor.id,
      territoryId,
      source: LeadSource.FIELD,
      status,
      title: input.title ?? input.prospectCompany ?? "Field lead",
      notes: input.notes,
      prospectName: input.prospectName,
      prospectCompany: input.prospectCompany,
      prospectPhone: input.prospectPhone,
      prospectEmail: input.prospectEmail,
    },
    include: leadInclude,
  });
  if (assignedSalespersonId && assignedSalespersonId !== actor.id) {
    await safeNotify(() =>
      notifyUsers([assignedSalespersonId], "LEAD_ASSIGNED", "Lead assigned", `${lead.leadNumber} was assigned to you`, {
        entityType: "LEAD",
        entityId: lead.id,
      }),
    );
  }
  return serializeLead(lead);
}

export async function updateLead(
  actor: Actor,
  id: string,
  input: { title?: string; notes?: string; status?: LeadStatus; lostReason?: string; customerId?: string | null },
) {
  const existing = await assertLeadAccess(actor, id, true);

  if (input.customerId) await assertCustomerAccess(actor, input.customerId);

  if (input.status && input.status !== existing.status) {
    const allowed = TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(input.status)) {
      throw new AppError(409, `Lead cannot move from ${existing.status} to ${input.status}`);
    }
    if (input.status === LeadStatus.ASSIGNED && !existing.assignedSalespersonId) {
      throw new AppError(409, "Assign a salesperson before marking the lead as assigned");
    }
  }

  const lead = await prisma.lead.update({
    where: { id },
    data: {
      title: input.title,
      notes: input.notes,
      status: input.status,
      lostReason: input.lostReason,
      customerId: input.customerId === undefined ? undefined : input.customerId,
    },
    include: leadInclude,
  });
  return serializeLead(lead);
}

export async function assignLead(actor: Actor, id: string, assignedSalespersonId: string, territoryId?: string) {
  if (!canAssignLeads(actor.role)) {
    throw new AppError(403, "Only a sales manager can assign leads");
  }
  await assertLeadAccess(actor, id, true);

  const salesperson = await prisma.user.findUnique({ where: { id: assignedSalespersonId } });
  if (!salesperson || !salesperson.isActive) throw new AppError(400, "Salesperson not found");
  if (salesperson.role !== Role.SALES_EXECUTIVE && salesperson.role !== Role.REGIONAL_SALES_MANAGER) {
    throw new AppError(400, "Leads can be assigned to a sales executive or regional manager");
  }

  const nextTerritory = territoryId ?? (await primaryTerritoryId(assignedSalespersonId));
  if (actor.role === Role.REGIONAL_SALES_MANAGER) {
    const allowed = await territoryIdsFor(actor.id);
    if (!nextTerritory || !allowed.includes(nextTerritory)) {
      throw new AppError(403, "You can only assign leads inside your territory");
    }
    const salespersonTerritories = await territoryIdsFor(assignedSalespersonId);
    if (!salespersonTerritories.some((item) => allowed.includes(item))) {
      throw new AppError(403, "That salesperson is outside your territory");
    }
  }

  const lead = await prisma.lead.update({
    where: { id },
    data: {
      assignedSalespersonId,
      territoryId: nextTerritory,
      status: LeadStatus.ASSIGNED,
    },
    include: leadInclude,
  });

  if (lead.customerId) {
    await prisma.customer.update({
      where: { id: lead.customerId },
      data: { assignedSalespersonId, territoryId: nextTerritory ?? undefined },
    });
  }

  await safeNotify(() =>
    notifyUsers([assignedSalespersonId], "LEAD_ASSIGNED", "Lead assigned", `${lead.leadNumber} was assigned to you`, {
      entityType: "LEAD",
      entityId: lead.id,
    }),
  );

  return serializeLead(lead);
}

export interface ConvertEnquiryInput {
  customerId?: string;
  companyName?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  type?: CustomerType;
  assignedSalespersonId?: string;
  territoryId?: string;
  notes?: string;
}

export async function convertEnquiry(actor: Actor, enquiryId: string, input: ConvertEnquiryInput) {
  const enquiry = await prisma.enquiry.findUnique({
    where: { id: enquiryId },
    include: { lead: true, customer: true },
  });
  if (!enquiry) throw new AppError(404, "Enquiry not found");
  if (enquiry.lead || enquiry.status === EnquiryStatus.CONVERTED) {
    throw new AppError(409, "This enquiry has already been converted");
  }

  let customerId = input.customerId ?? enquiry.customerId ?? null;
  if (customerId) {
    await assertCustomerAccess(actor, customerId);
  } else {
    const companyName = input.companyName?.trim() || enquiry.guestCompany?.trim() || enquiry.guestName?.trim();
    if (!companyName) throw new AppError(400, "A company name is required to create the customer");
    const customer = await createCustomer(actor, {
      companyName,
      type: input.type ?? CustomerType.CUSTOMER,
      email: input.email ?? enquiry.guestEmail,
      phone: input.phone ?? enquiry.guestPhone,
      requirementNotes: enquiry.message,
      assignedSalespersonId: input.assignedSalespersonId,
      territoryId: input.territoryId,
      contacts: [
        {
          name: input.contactName ?? enquiry.guestName ?? companyName,
          email: input.email ?? enquiry.guestEmail,
          phone: input.phone ?? enquiry.guestPhone,
          isPrimary: true,
        },
      ],
    });
    customerId = customer.id;
  }

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  const assignedSalespersonId =
    input.assignedSalespersonId ??
    customer?.assignedSalespersonId ??
    (actor.role === Role.SALES_EXECUTIVE ? actor.id : null);
  const territoryId = input.territoryId ?? customer?.territoryId ?? (await primaryTerritoryId(actor.id));

  const lead = await prisma.$transaction(async (tx) => {
    await tx.enquiry.update({
      where: { id: enquiry.id },
      data: { customerId, status: EnquiryStatus.CONVERTED },
    });

    return tx.lead.create({
      data: {
        leadNumber: leadNumber(),
        enquiryId: enquiry.id,
        customerId,
        assignedSalespersonId,
        createdById: actor.id,
        territoryId,
        source: enquiry.source === "FIELD" ? LeadSource.FIELD : LeadSource.APP,
        status: assignedSalespersonId ? LeadStatus.ASSIGNED : LeadStatus.NEW,
        title: customer?.companyName ?? enquiry.guestCompany ?? enquiry.enquiryNumber,
        notes: input.notes ?? enquiry.message,
        prospectName: enquiry.guestName,
        prospectCompany: enquiry.guestCompany,
        prospectPhone: enquiry.guestPhone,
        prospectEmail: enquiry.guestEmail,
      },
      include: leadInclude,
    });
  });

  if (lead.assignedSalespersonId) {
    await safeNotify(() =>
      notifyUsers(
        [lead.assignedSalespersonId],
        "ENQUIRY_ASSIGNED",
        "New enquiry assigned",
        `${enquiry.enquiryNumber} was converted and assigned to you`,
        { entityType: "LEAD", entityId: lead.id },
      ),
    );
  }

  return serializeLead(lead);
}
