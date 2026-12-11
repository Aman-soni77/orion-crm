import { LeadStatus, OrderStatus, Prisma, QuotationStatus, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { Actor, customerScope, leadScope, territoryIdsFor } from "../middleware/scope";
import { AppError } from "../utils/AppError";

const DASHBOARD_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.DIRECTOR_MANAGEMENT,
  Role.SALES_HEAD,
  Role.REGIONAL_SALES_MANAGER,
  Role.SALES_EXECUTIVE,
];

function num(value: Prisma.Decimal | number | null | undefined) {
  return value == null ? 0 : Number(value);
}

function startOfWeek(now: Date) {
  const date = new Date(now);
  const day = date.getDay();
  const diff = day === 0 ? 6 : day - 1;
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - diff);
  return date;
}

function startOfMonth(now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function startOfPreviousMonth(now: Date) {
  return new Date(now.getFullYear(), now.getMonth() - 1, 1);
}

async function quotationScope(actor: Actor): Promise<Prisma.QuotationWhereInput> {
  if (actor.role === Role.SALES_EXECUTIVE) {
    return { OR: [{ createdById: actor.id }, { customer: await customerScope(actor) }] };
  }
  if (actor.role === Role.REGIONAL_SALES_MANAGER) {
    return { customer: await customerScope(actor) };
  }
  return {};
}

async function orderScope(actor: Actor): Promise<Prisma.OrderWhereInput> {
  if (actor.role === Role.SALES_EXECUTIVE) {
    return { OR: [{ createdById: actor.id }, { customer: await customerScope(actor) }] };
  }
  if (actor.role === Role.REGIONAL_SALES_MANAGER) {
    return { customer: await customerScope(actor) };
  }
  return {};
}

export async function managementDashboard(actor: Actor) {
  if (!DASHBOARD_ROLES.includes(actor.role)) {
    throw new AppError(403, "Dashboard is available to sales and management roles");
  }

  const now = new Date();
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);
  const previousStart = startOfPreviousMonth(now);
  const customers =
    actor.role === Role.SALES_EXECUTIVE ? { assignedSalespersonId: actor.id } : await customerScope(actor);
  const leads =
    actor.role === Role.SALES_EXECUTIVE
      ? { OR: [{ assignedSalespersonId: actor.id }, { createdById: actor.id }] }
      : await leadScope(actor);
  const quotations =
    actor.role === Role.SALES_EXECUTIVE ? { createdById: actor.id } : await quotationScope(actor);
  const orders = actor.role === Role.SALES_EXECUTIVE ? { createdById: actor.id } : await orderScope(actor);
  const territoryIds = actor.role === Role.REGIONAL_SALES_MANAGER ? await territoryIdsFor(actor.id) : null;

  const enquiryWhere: Prisma.EnquiryWhereInput =
    actor.role === Role.SALES_EXECUTIVE
      ? { OR: [{ submittedById: actor.id }, { customer: { assignedSalespersonId: actor.id } }] }
      : actor.role === Role.REGIONAL_SALES_MANAGER
        ? { customer: customers }
        : {};

  const confirmedStatuses: OrderStatus[] = [
    OrderStatus.CONFIRMED,
    OrderStatus.IN_PRODUCTION,
    OrderStatus.READY_TO_DISPATCH,
    OrderStatus.DISPATCHED,
    OrderStatus.DELIVERED,
  ];

  const [
    totalCustomers,
    enquiriesThisWeek,
    enquiriesThisMonth,
    activeLeads,
    pendingQuotations,
    confirmedOrders,
    currentRevenue,
    previousRevenue,
    salespeople,
    territories,
  ] = await Promise.all([
    prisma.customer.count({ where: { AND: [customers, { isActive: true }] } }),
    prisma.enquiry.count({ where: { AND: [enquiryWhere, { createdAt: { gte: weekStart } }] } }),
    prisma.enquiry.count({ where: { AND: [enquiryWhere, { createdAt: { gte: monthStart } }] } }),
    prisma.lead.count({
      where: { AND: [leads, { status: { in: [LeadStatus.NEW, LeadStatus.ASSIGNED, LeadStatus.IN_PROGRESS] } }] },
    }),
    prisma.quotation.count({
      where: {
        AND: [
          quotations,
          { status: { in: [QuotationStatus.PENDING_APPROVAL, QuotationStatus.SENT, QuotationStatus.NEGOTIATING] } },
        ],
      },
    }),
    prisma.order.count({ where: { AND: [orders, { status: { in: confirmedStatuses } }] } }),
    prisma.order.aggregate({
      where: { AND: [orders, { confirmedAt: { gte: monthStart }, status: { not: OrderStatus.CANCELLED } }] },
      _sum: { totalAmount: true },
    }),
    prisma.order.aggregate({
      where: {
        AND: [
          orders,
          { confirmedAt: { gte: previousStart, lt: monthStart }, status: { not: OrderStatus.CANCELLED } },
        ],
      },
      _sum: { totalAmount: true },
    }),
    prisma.user.findMany({
      where: {
        isActive: true,
        role: { in: [Role.SALES_EXECUTIVE, Role.REGIONAL_SALES_MANAGER] },
        ...(actor.role === Role.SALES_EXECUTIVE ? { id: actor.id } : {}),
        ...(territoryIds
          ? { territoryAssignments: { some: { territoryId: { in: territoryIds.length ? territoryIds : ["__none__"] } } } }
          : {}),
      },
      select: { id: true, firstName: true, lastName: true, role: true },
      orderBy: { firstName: "asc" },
    }),
    prisma.territory.findMany({
      where: {
        isActive: true,
        ...(territoryIds ? { id: { in: territoryIds.length ? territoryIds : ["__none__"] } } : {}),
        ...(actor.role === Role.SALES_EXECUTIVE
          ? { assignments: { some: { userId: actor.id } } }
          : {}),
      },
      select: { id: true, name: true, code: true, region: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const performance = [];
  for (const person of salespeople) {
    const [visitsDone, leadsConverted, acceptedQuotations, revenue] = await Promise.all([
      prisma.visit.count({ where: { salespersonId: person.id, checkOutAt: { not: null } } }),
      prisma.lead.count({ where: { assignedSalespersonId: person.id, status: LeadStatus.CONVERTED } }),
      prisma.quotation.count({ where: { createdById: person.id, status: QuotationStatus.ACCEPTED } }),
      prisma.order.aggregate({
        where: { createdById: person.id, confirmedAt: { not: null }, status: { not: OrderStatus.CANCELLED } },
        _sum: { totalAmount: true },
      }),
    ]);
    performance.push({
      salesperson: person,
      visitsDone,
      leadsConverted,
      acceptedQuotations,
      revenue: num(revenue._sum.totalAmount),
    });
  }

  const territoryReports = [];
  for (const territory of territories) {
    const own = actor.role === Role.SALES_EXECUTIVE;
    const [customerCount, leadCount, orderCount, revenue] = await Promise.all([
      prisma.customer.count({
        where: { territoryId: territory.id, isActive: true, ...(own ? { assignedSalespersonId: actor.id } : {}) },
      }),
      prisma.lead.count({
        where: {
          territoryId: territory.id,
          ...(own ? { OR: [{ assignedSalespersonId: actor.id }, { createdById: actor.id }] } : {}),
        },
      }),
      prisma.order.count({
        where: {
          customer: { territoryId: territory.id },
          confirmedAt: { not: null },
          ...(own ? { createdById: actor.id } : {}),
        },
      }),
      prisma.order.aggregate({
        where: {
          customer: { territoryId: territory.id },
          confirmedAt: { not: null },
          status: { not: OrderStatus.CANCELLED },
          ...(own ? { createdById: actor.id } : {}),
        },
        _sum: { totalAmount: true },
      }),
    ]);
    territoryReports.push({
      territory,
      customers: customerCount,
      leads: leadCount,
      confirmedOrders: orderCount,
      revenue: num(revenue._sum.totalAmount),
    });
  }

  const current = num(currentRevenue._sum.totalAmount);
  const previous = num(previousRevenue._sum.totalAmount);
  const changePercent = previous === 0 ? (current === 0 ? 0 : 100) : Math.round(((current - previous) / previous) * 1000) / 10;

  return {
    scope:
      actor.role === Role.SALES_EXECUTIVE
        ? "own"
        : actor.role === Role.REGIONAL_SALES_MANAGER
          ? "territory"
          : "organization",
    totalCustomers,
    enquiriesThisWeek,
    enquiriesThisMonth,
    activeLeads,
    pendingQuotations,
    confirmedOrders,
    revenue: {
      currentPeriod: current,
      previousPeriod: previous,
      changePercent,
      periodLabel: "This month vs previous month",
    },
    salespersonPerformance: performance,
    territoryReports,
  };
}
