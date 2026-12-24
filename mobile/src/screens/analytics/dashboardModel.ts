import { api, Role, SessionUser } from "../../api/client";
import { DashboardData } from "../../api/dashboard";
import { CustomerRecord, EnquiryRecord } from "../../api/crm";
import { OrderRecord } from "../../api/orders";
import { QuotationRecord } from "../../api/quotations";
import { AlertItem } from "../../components/dashboard/AlertPanel";
import { LeaderboardRow } from "../../components/dashboard/LeaderboardPanel";

export type DashboardLayout = "admin" | "sales";

export type Notice = {
  id: string;
  title: string;
  body: string;
  type: string;
  readAt: string | null;
};

const ACTIVE_ORDER = new Set(["PENDING_PO_VERIFICATION", "PO_VERIFIED", "CONFIRMED", "IN_PRODUCTION", "READY_TO_DISPATCH"]);
const OPEN_ENQUIRY = new Set(["NEW", "IN_REVIEW"]);

export function dashboardLayout(role: Role): DashboardLayout {
  return role === "SUPER_ADMIN" || role === "DIRECTOR_MANAGEMENT" ? "admin" : "sales";
}

export function isThisMonth(value?: string) {
  if (!value) return false;
  const date = new Date(value);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
}

async function settled<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch {
    return null;
  }
}

export type LoadedDashboard = {
  dashboard: DashboardData | null;
  enquiries: EnquiryRecord[];
  orders: OrderRecord[];
  dealers: CustomerRecord[];
  quotations: QuotationRecord[];
  notices: Notice[];
  errors: string[];
};

export async function loadDashboard(user: SessionUser): Promise<LoadedDashboard> {
  const layout = dashboardLayout(user.role);
  const errors: string[] = [];

  const dashboard = await settled(api<DashboardData>("/api/dashboard"));
  if (!dashboard) errors.push("Dashboard figures could not be loaded.");

  const enquiries = (await settled(api<EnquiryRecord[]>("/api/enquiries"))) ?? [];
  const noticesResult = await settled(api<{ unread: number; items: Notice[] }>("/api/notifications"));
  const notices = noticesResult?.items ?? [];

  if (layout === "admin") {
    const orders = (await settled(api<OrderRecord[]>("/api/orders"))) ?? [];
    const dealers = (await settled(api<CustomerRecord[]>("/api/customers?type=DEALER"))) ?? [];
    return { dashboard, enquiries, orders, dealers, quotations: [], notices, errors };
  }

  const quotations = (await settled(api<QuotationRecord[]>("/api/quotations"))) ?? [];
  return { dashboard, enquiries, orders: [], dealers: [], quotations, notices, errors };
}

export function adminStats(data: LoadedDashboard) {
  return {
    totalEnquiries: String(data.enquiries.length),
    activeOrders: String(data.orders.filter((row) => ACTIVE_ORDER.has(row.status)).length),
    lowStock: "—",
    dealers: String(data.dealers.length),
  };
}

export function salesStats(data: LoadedDashboard) {
  return {
    openEnquiries: String(data.enquiries.filter((row) => OPEN_ENQUIRY.has(row.status)).length),
    quotationsSent: String(data.quotations.filter((row) => row.status === "SENT").length),
    convertedThisMonth: String(
      data.enquiries.filter((row) => row.status === "CONVERTED" && isThisMonth(row.createdAt)).length,
    ),
    monthlyTarget: "—",
  };
}

export function alertItems(notices: Notice[]): AlertItem[] {
  return notices.slice(0, 5).map((notice) => ({
    id: notice.id,
    title: notice.title,
    body: notice.body,
    tone: notice.readAt ? "neutral" : "warning",
  }));
}

export function leaderboardRows(dashboard: DashboardData | null): LeaderboardRow[] {
  return [...(dashboard?.salespersonPerformance ?? [])]
    .sort((a, b) => b.leadsConverted - a.leadsConverted)
    .slice(0, 5)
    .map((row) => ({
      id: row.salesperson.id,
      name: `${row.salesperson.firstName} ${row.salesperson.lastName}`,
      deals: row.leadsConverted,
    }));
}
