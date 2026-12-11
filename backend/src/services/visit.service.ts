import { Prisma, Role, VisitStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";
import { Actor, assertCustomerAccess, visitScope } from "../middleware/scope";

const visitInclude = {
  customer: { select: { id: true, companyName: true, city: true, territoryId: true } },
  salesperson: { select: { id: true, firstName: true, lastName: true } },
  lead: { select: { id: true, leadNumber: true, status: true } },
} satisfies Prisma.VisitInclude;

function serializeVisit(visit: Prisma.VisitGetPayload<{ include: typeof visitInclude }>) {
  return {
    id: visit.id,
    status: visit.status,
    customer: visit.customer,
    salesperson: visit.salesperson,
    lead: visit.lead,
    plannedAt: visit.plannedAt,
    checkInAt: visit.checkInAt,
    checkInLat: visit.checkInLat == null ? null : Number(visit.checkInLat),
    checkInLng: visit.checkInLng == null ? null : Number(visit.checkInLng),
    checkOutAt: visit.checkOutAt,
    checkOutLat: visit.checkOutLat == null ? null : Number(visit.checkOutLat),
    checkOutLng: visit.checkOutLng == null ? null : Number(visit.checkOutLng),
    meetingReportNotes: visit.meetingReportNotes,
    outcome: visit.outcome,
    nextAction: visit.nextAction,
    createdAt: visit.createdAt,
    updatedAt: visit.updatedAt,
  };
}

function assertCoordinates(latitude: number, longitude: number) {
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new AppError(400, "GPS coordinates are out of range");
  }
}

export async function listVisits(actor: Actor, query: { mine?: boolean; customerId?: string }) {
  const scope = await visitScope(actor);
  const rows = await prisma.visit.findMany({
    where: {
      AND: [scope, query.mine ? { salespersonId: actor.id } : {}, query.customerId ? { customerId: query.customerId } : {}],
    },
    include: visitInclude,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map(serializeVisit);
}

export async function getVisit(actor: Actor, id: string) {
  const scope = await visitScope(actor);
  const visit = await prisma.visit.findFirst({ where: { id, ...scope }, include: visitInclude });
  if (!visit) throw new AppError(404, "Visit not found");
  return serializeVisit(visit);
}

export async function checkIn(
  actor: Actor,
  input: { customerId: string; leadId?: string; latitude: number; longitude: number; visitId?: string },
) {
  assertCoordinates(input.latitude, input.longitude);
  await assertCustomerAccess(actor, input.customerId);

  if (input.leadId) {
    const lead = await prisma.lead.findUnique({ where: { id: input.leadId } });
    if (!lead) throw new AppError(404, "Lead not found");
  }

  const openVisit = await prisma.visit.findFirst({
    where: { salespersonId: actor.id, status: VisitStatus.CHECKED_IN },
  });
  if (openVisit && openVisit.id !== input.visitId) {
    throw new AppError(409, "Check out of the current visit before starting another");
  }

  if (input.visitId) {
    const existing = await prisma.visit.findUnique({ where: { id: input.visitId } });
    if (!existing) throw new AppError(404, "Visit not found");
    if (existing.salespersonId !== actor.id) throw new AppError(403, "You can only check in to your own visit");
    if (existing.checkInAt) throw new AppError(409, "This visit is already checked in");

    const visit = await prisma.visit.update({
      where: { id: existing.id },
      data: {
        status: VisitStatus.CHECKED_IN,
        checkInAt: new Date(),
        checkInLat: input.latitude,
        checkInLng: input.longitude,
      },
      include: visitInclude,
    });
    return serializeVisit(visit);
  }

  const visit = await prisma.visit.create({
    data: {
      salespersonId: actor.id,
      customerId: input.customerId,
      leadId: input.leadId,
      status: VisitStatus.CHECKED_IN,
      checkInAt: new Date(),
      checkInLat: input.latitude,
      checkInLng: input.longitude,
    },
    include: visitInclude,
  });
  return serializeVisit(visit);
}

export async function checkOut(actor: Actor, id: string, input: { latitude?: number; longitude?: number }) {
  const visit = await prisma.visit.findUnique({ where: { id } });
  if (!visit) throw new AppError(404, "Visit not found");
  if (visit.salespersonId !== actor.id && actor.role !== Role.SUPER_ADMIN) {
    throw new AppError(403, "You can only check out of your own visit");
  }
  if (!visit.checkInAt) {
    throw new AppError(409, "Check-out is blocked because this visit has no check-in");
  }
  if (visit.checkOutAt) throw new AppError(409, "This visit is already checked out");

  if (input.latitude != null && input.longitude != null) {
    assertCoordinates(input.latitude, input.longitude);
  }

  const updated = await prisma.visit.update({
    where: { id },
    data: {
      checkOutAt: new Date(),
      checkOutLat: input.latitude,
      checkOutLng: input.longitude,
      status: visit.meetingReportNotes ? VisitStatus.COMPLETED : VisitStatus.CHECKED_IN,
    },
    include: visitInclude,
  });
  return serializeVisit(updated);
}

export async function saveVisitReport(
  actor: Actor,
  id: string,
  input: {
    meetingReportNotes: string;
    outcome?: string;
    nextAction?: string;
    followUpAt?: string;
    followUpNote?: string;
  },
) {
  const visit = await prisma.visit.findUnique({ where: { id } });
  if (!visit) throw new AppError(404, "Visit not found");
  if (visit.salespersonId !== actor.id && actor.role !== Role.SUPER_ADMIN) {
    throw new AppError(403, "You can only report on your own visit");
  }
  if (!visit.checkInAt) throw new AppError(409, "A meeting report requires a checked-in visit");

  const updated = await prisma.visit.update({
    where: { id },
    data: {
      meetingReportNotes: input.meetingReportNotes.trim(),
      outcome: input.outcome ?? null,
      nextAction: input.nextAction ?? null,
      status: visit.checkOutAt ? VisitStatus.COMPLETED : visit.status,
    },
    include: visitInclude,
  });

  if (input.followUpAt && input.followUpNote) {
    await prisma.followUp.create({
      data: {
        salespersonId: visit.salespersonId,
        customerId: visit.customerId,
        leadId: visit.leadId,
        visitId: visit.id,
        dueAt: new Date(input.followUpAt),
        note: input.followUpNote.trim(),
      },
    });
  }

  return serializeVisit(updated);
}

export async function createPlannedVisit(actor: Actor, input: { customerId: string; leadId?: string; plannedAt?: string }) {
  await assertCustomerAccess(actor, input.customerId);
  const visit = await prisma.visit.create({
    data: {
      salespersonId: actor.id,
      customerId: input.customerId,
      leadId: input.leadId,
      status: VisitStatus.PLANNED,
      plannedAt: input.plannedAt ? new Date(input.plannedAt) : new Date(),
    },
    include: visitInclude,
  });
  return serializeVisit(visit);
}
