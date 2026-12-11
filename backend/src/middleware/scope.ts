import { Prisma, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";

export interface Actor {
  id: string;
  role: Role;
  customerId: string | null;
}

const GLOBAL_READ_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.DIRECTOR_MANAGEMENT,
  Role.SALES_HEAD,
  Role.TECHNICAL_TEAM,
  Role.ACCOUNTS_TEAM,
  Role.OPERATIONS_TEAM,
];

export async function territoryIdsFor(userId: string): Promise<string[]> {
  const rows = await prisma.territoryAssignment.findMany({
    where: { userId },
    select: { territoryId: true },
  });
  return rows.map((row) => row.territoryId);
}

export async function primaryTerritoryId(userId: string): Promise<string | null> {
  const assignment = await prisma.territoryAssignment.findFirst({
    where: { userId },
    orderBy: { isPrimary: "desc" },
  });
  return assignment?.territoryId ?? null;
}

/**
 * Sales executives see records assigned to them or belonging to their territories.
 * Regional managers see records in their assigned territories.
 * Management and support roles with customer access see the full book.
 */
export async function customerScope(actor: Actor): Promise<Prisma.CustomerWhereInput> {
  if (actor.role === Role.SALES_EXECUTIVE) {
    const territoryIds = await territoryIdsFor(actor.id);
    return {
      OR: [
        { assignedSalespersonId: actor.id },
        ...(territoryIds.length ? [{ territoryId: { in: territoryIds } }] : []),
      ],
    };
  }

  if (actor.role === Role.REGIONAL_SALES_MANAGER) {
    const territoryIds = await territoryIdsFor(actor.id);
    return { territoryId: { in: territoryIds.length ? territoryIds : ["__none__"] } };
  }

  if (actor.role === Role.CUSTOMER_DEALER) {
    return { id: actor.customerId ?? "__none__" };
  }

  if (GLOBAL_READ_ROLES.includes(actor.role)) return {};
  return { id: "__none__" };
}

export async function leadScope(actor: Actor): Promise<Prisma.LeadWhereInput> {
  if (actor.role === Role.SALES_EXECUTIVE) {
    const territoryIds = await territoryIdsFor(actor.id);
    return {
      OR: [
        { assignedSalespersonId: actor.id },
        { createdById: actor.id },
        ...(territoryIds.length ? [{ territoryId: { in: territoryIds } }] : []),
      ],
    };
  }

  if (actor.role === Role.REGIONAL_SALES_MANAGER) {
    const territoryIds = await territoryIdsFor(actor.id);
    return { territoryId: { in: territoryIds.length ? territoryIds : ["__none__"] } };
  }

  if (GLOBAL_READ_ROLES.includes(actor.role) || actor.role === Role.SALES_HEAD) return {};
  return { id: "__none__" };
}

export async function visitScope(actor: Actor): Promise<Prisma.VisitWhereInput> {
  if (actor.role === Role.SALES_EXECUTIVE) {
    const territoryIds = await territoryIdsFor(actor.id);
    return {
      OR: [
        { salespersonId: actor.id },
        ...(territoryIds.length ? [{ customer: { territoryId: { in: territoryIds } } }] : []),
      ],
    };
  }

  if (actor.role === Role.REGIONAL_SALES_MANAGER) {
    const territoryIds = await territoryIdsFor(actor.id);
    return { customer: { territoryId: { in: territoryIds.length ? territoryIds : ["__none__"] } } };
  }

  return {};
}

export async function assertCustomerAccess(actor: Actor, customerId: string, write = false) {
  const scope = await customerScope(actor);
  const customer = await prisma.customer.findFirst({ where: { id: customerId, ...scope } });
  if (!customer) throw new AppError(404, "Customer not found");

  if (write && actor.role === Role.SALES_EXECUTIVE) {
    const territoryIds = await territoryIdsFor(actor.id);
    const owns = customer.assignedSalespersonId === actor.id;
    const inTerritory = Boolean(customer.territoryId && territoryIds.includes(customer.territoryId));
    if (!owns && !inTerritory) {
      throw new AppError(403, "You can only edit customers assigned to you or your territory");
    }
  }

  if (write && actor.role === Role.REGIONAL_SALES_MANAGER) {
    const territoryIds = await territoryIdsFor(actor.id);
    if (!customer.territoryId || !territoryIds.includes(customer.territoryId)) {
      throw new AppError(403, "You can only edit customers in your territory");
    }
  }

  return customer;
}

export async function assertLeadAccess(actor: Actor, leadId: string, write = false) {
  const scope = await leadScope(actor);
  const lead = await prisma.lead.findFirst({ where: { id: leadId, ...scope } });
  if (!lead) throw new AppError(404, "Lead not found");

  if (write && actor.role === Role.SALES_EXECUTIVE) {
    const territoryIds = await territoryIdsFor(actor.id);
    const owns = lead.assignedSalespersonId === actor.id || lead.createdById === actor.id;
    const inTerritory = Boolean(lead.territoryId && territoryIds.includes(lead.territoryId));
    if (!owns && !inTerritory) {
      throw new AppError(403, "You can only edit leads assigned to you or your territory");
    }
  }

  if (write && actor.role === Role.REGIONAL_SALES_MANAGER) {
    const territoryIds = await territoryIdsFor(actor.id);
    if (!lead.territoryId || !territoryIds.includes(lead.territoryId)) {
      throw new AppError(403, "You can only edit leads in your territory");
    }
  }

  return lead;
}

export function canAssignLeads(role: Role): boolean {
  return (
    role === Role.SUPER_ADMIN ||
    role === Role.SALES_HEAD ||
    role === Role.REGIONAL_SALES_MANAGER ||
    role === Role.DIRECTOR_MANAGEMENT
  );
}
