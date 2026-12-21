import { Role } from "./client";

export interface DashboardData {
  scope: string;
  totalCustomers: number;
  enquiriesThisWeek: number;
  enquiriesThisMonth: number;
  activeLeads: number;
  pendingQuotations: number;
  confirmedOrders: number;
  revenue: { currentPeriod: number; previousPeriod: number; changePercent: number; periodLabel: string };
  salespersonPerformance: {
    salesperson: { id: string; firstName: string; lastName: string };
    visitsDone: number;
    leadsConverted: number;
    acceptedQuotations: number;
    revenue: number;
  }[];
  territoryReports: {
    territory: { id: string; name: string; code: string };
    customers: number;
    leads: number;
    confirmedOrders: number;
    revenue: number;
  }[];
}

export const DASHBOARD_ROLES: Role[] = [
  "SUPER_ADMIN",
  "DIRECTOR_MANAGEMENT",
  "SALES_HEAD",
  "REGIONAL_SALES_MANAGER",
  "SALES_EXECUTIVE",
];

export function canViewDashboard(role?: Role) {
  return !!role && DASHBOARD_ROLES.includes(role);
}
