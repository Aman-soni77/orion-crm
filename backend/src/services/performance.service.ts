import { LeadStatus, Prisma, Role, VisitStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { Actor, territoryIdsFor } from "../middleware/scope";

export async function salesPerformance(actor: Actor, query: { territoryId?: string; from?: string; to?: string }) {
  const territoryFilter =
    actor.role === Role.REGIONAL_SALES_MANAGER
      ? await territoryIdsFor(actor.id)
      : query.territoryId
        ? [query.territoryId]
        : null;

  const from = query.from ? new Date(query.from) : undefined;
  const to = query.to ? new Date(query.to) : undefined;
  const dateFilter = from || to ? { gte: from, lte: to } : undefined;

  const visitWhere: Prisma.VisitWhereInput = {
    status: { in: [VisitStatus.COMPLETED, VisitStatus.CHECKED_IN] },
    checkInAt: dateFilter ? { not: null, ...dateFilter } : { not: null },
    ...(territoryFilter ? { customer: { territoryId: { in: territoryFilter } } } : {}),
  };

  const leadWhere: Prisma.LeadWhereInput = {
    status: LeadStatus.CONVERTED,
    ...(dateFilter ? { updatedAt: dateFilter } : {}),
    ...(territoryFilter ? { territoryId: { in: territoryFilter } } : {}),
  };

  const [visits, convertedLeads, salespeople, territories] = await Promise.all([
    prisma.visit.findMany({
      where: visitWhere,
      select: {
        salespersonId: true,
        status: true,
        checkOutAt: true,
        salesperson: { select: { id: true, firstName: true, lastName: true } },
        customer: { select: { territoryId: true, territory: { select: { id: true, name: true, code: true } } } },
      },
    }),
    prisma.lead.findMany({
      where: leadWhere,
      select: {
        assignedSalespersonId: true,
        territoryId: true,
        assignedSalesperson: { select: { id: true, firstName: true, lastName: true } },
        territory: { select: { id: true, name: true, code: true } },
      },
    }),
    prisma.user.findMany({
      where: { role: { in: [Role.SALES_EXECUTIVE, Role.REGIONAL_SALES_MANAGER] }, isActive: true },
      select: { id: true, firstName: true, lastName: true, role: true },
    }),
    prisma.territory.findMany({
      where: territoryFilter ? { id: { in: territoryFilter } } : { isActive: true },
      select: { id: true, name: true, code: true, region: true },
    }),
  ]);

  const bySalesperson = salespeople.map((person) => {
    const personVisits = visits.filter((visit) => visit.salespersonId === person.id);
    return {
      salesperson: person,
      visitsDone: personVisits.filter((visit) => visit.checkOutAt || visit.status === VisitStatus.COMPLETED).length,
      leadsConverted: convertedLeads.filter((lead) => lead.assignedSalespersonId === person.id).length,
    };
  });

  const byTerritory = territories.map((territory) => ({
    territory,
    visitsDone: visits.filter(
      (visit) =>
        visit.customer.territoryId === territory.id && (visit.checkOutAt || visit.status === VisitStatus.COMPLETED),
    ).length,
    leadsConverted: convertedLeads.filter((lead) => lead.territoryId === territory.id).length,
  }));

  return {
    totals: {
      visitsDone: visits.filter((visit) => visit.checkOutAt || visit.status === VisitStatus.COMPLETED).length,
      leadsConverted: convertedLeads.length,
    },
    bySalesperson,
    byTerritory,
  };
}

export async function listSalespeople(actor: Actor) {
  const territoryIds = actor.role === Role.REGIONAL_SALES_MANAGER ? await territoryIdsFor(actor.id) : null;
  return prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: [Role.SALES_EXECUTIVE, Role.REGIONAL_SALES_MANAGER] },
      ...(territoryIds
        ? { territoryAssignments: { some: { territoryId: { in: territoryIds.length ? territoryIds : ["__none__"] } } } }
        : {}),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      territoryAssignments: { select: { territoryId: true, isPrimary: true, territory: { select: { name: true, code: true } } } },
    },
    orderBy: { firstName: "asc" },
  });
}

export async function listTerritories(actor: Actor) {
  const territoryIds = actor.role === Role.REGIONAL_SALES_MANAGER ? await territoryIdsFor(actor.id) : null;
  return prisma.territory.findMany({
    where: {
      isActive: true,
      ...(territoryIds ? { id: { in: territoryIds.length ? territoryIds : ["__none__"] } } : {}),
    },
    select: { id: true, name: true, code: true, region: true, state: true },
    orderBy: { name: "asc" },
  });
}
