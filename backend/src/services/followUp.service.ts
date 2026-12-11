import { Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";
import { Actor, territoryIdsFor } from "../middleware/scope";

function serialize(item: {
  id: string;
  dueAt: Date;
  note: string;
  completedAt: Date | null;
  customerId: string | null;
  leadId: string | null;
  visitId: string | null;
  salespersonId: string;
  customer: { id: string; companyName: string } | null;
  lead: { id: string; leadNumber: string } | null;
}) {
  return {
    id: item.id,
    dueAt: item.dueAt,
    note: item.note,
    completedAt: item.completedAt,
    customer: item.customer,
    lead: item.lead,
    visitId: item.visitId,
    salespersonId: item.salespersonId,
    overdue: !item.completedAt && item.dueAt.getTime() < Date.now(),
  };
}

const include = {
  customer: { select: { id: true, companyName: true } },
  lead: { select: { id: true, leadNumber: true } },
} as const;

export async function listFollowUps(actor: Actor, query: { includeCompleted?: boolean; mine?: boolean }) {
  const where =
    actor.role === Role.SALES_EXECUTIVE || query.mine
      ? { salespersonId: actor.id }
      : actor.role === Role.REGIONAL_SALES_MANAGER
        ? { salesperson: { territoryAssignments: { some: { territoryId: { in: await territoryIdsFor(actor.id) } } } } }
        : {};

  const rows = await prisma.followUp.findMany({
    where: {
      ...where,
      ...(query.includeCompleted ? {} : { completedAt: null }),
    },
    include,
    orderBy: { dueAt: "asc" },
    take: 200,
  });
  return rows.map(serialize);
}

export async function createFollowUp(
  actor: Actor,
  input: { dueAt: string; note: string; customerId?: string; leadId?: string; visitId?: string; salespersonId?: string },
) {
  const salespersonId =
    actor.role === Role.SALES_EXECUTIVE ? actor.id : (input.salespersonId ?? actor.id);

  const followUp = await prisma.followUp.create({
    data: {
      salespersonId,
      customerId: input.customerId,
      leadId: input.leadId,
      visitId: input.visitId,
      dueAt: new Date(input.dueAt),
      note: input.note.trim(),
    },
    include,
  });
  return serialize(followUp);
}

export async function completeFollowUp(actor: Actor, id: string) {
  const existing = await prisma.followUp.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "Follow-up not found");
  if (actor.role === Role.SALES_EXECUTIVE && existing.salespersonId !== actor.id) {
    throw new AppError(403, "You can only complete your own follow-ups");
  }
  const updated = await prisma.followUp.update({
    where: { id },
    data: { completedAt: new Date() },
    include,
  });
  return serialize(updated);
}
