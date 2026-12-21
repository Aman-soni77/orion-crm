import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { CompositeNavigationProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { api, Role, SessionUser } from "../../api/client";
import { canViewDashboard, DashboardData } from "../../api/dashboard";
import { InvoiceRecord, OrderRecord } from "../../api/orders";
import { QuotationRecord } from "../../api/quotations";
import { NumberFormat } from "../../design/AnimatedNumber";
import { IconName } from "../../design/Icon";
import { Tone } from "../../design/tones";
import { MainTabParamList, RootStackParamList } from "../../navigation/types";

export type HomeNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, "Home">,
  NativeStackNavigationProp<RootStackParamList>
>;

export type HomeStat = {
  key: string;
  label: string;
  value: number;
  format?: NumberFormat;
  icon: IconName;
  tone: Tone;
  hint?: string;
  open?: (navigation: HomeNavigation) => void;
};

export type HomeHighlight = {
  label: string;
  value: number;
  format: NumberFormat;
  caption: string;
  changePercent?: number;
};

export type TerritoryBar = { id: string; name: string; value: number };

export type HomeInsights = {
  highlight?: HomeHighlight;
  stats: HomeStat[];
  territories: TerritoryBar[];
};

export type QuickActionDef = {
  key: string;
  label: string;
  caption: string;
  icon: IconName;
  tone: Tone;
  open: (navigation: HomeNavigation) => void;
};

const MANAGERS: Role[] = ["SUPER_ADMIN", "DIRECTOR_MANAGEMENT", "SALES_HEAD", "REGIONAL_SALES_MANAGER"];
const ACTIVE_ORDER = new Set(["PENDING_PO_VERIFICATION", "PO_VERIFIED", "CONFIRMED", "IN_PRODUCTION", "READY_TO_DISPATCH"]);
const OPEN_QUOTATION = new Set(["DRAFT", "PENDING_APPROVAL", "SENT", "NEGOTIATING", "APPROVED"]);

function count<T>(rows: T[], predicate: (row: T) => boolean) {
  return rows.reduce((total, row) => (predicate(row) ? total + 1 : total), 0);
}

function sum<T>(rows: T[], pick: (row: T) => number) {
  return rows.reduce((total, row) => total + (Number(pick(row)) || 0), 0);
}

export function roleLabel(role: Role) {
  return role
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

async function salesInsights(user: SessionUser): Promise<HomeInsights> {
  const data = await api<DashboardData>("/api/dashboard");
  const manager = MANAGERS.includes(user.role);

  return {
    highlight: {
      label: "Revenue",
      value: data.revenue.currentPeriod,
      format: "inrCompact",
      caption: data.revenue.periodLabel,
      changePercent: data.revenue.changePercent,
    },
    stats: [
      {
        key: "orders",
        label: "Confirmed orders",
        value: data.confirmedOrders,
        icon: "box",
        tone: "orange",
        open: (nav) => nav.navigate("OrderList"),
      },
      {
        key: "leads",
        label: "Active leads",
        value: data.activeLeads,
        icon: "target",
        tone: "blue",
        open: (nav) => (manager ? nav.navigate("TeamLeads") : nav.navigate("LeadList", { mine: true })),
      },
      {
        key: "quotes",
        label: "Pending quotations",
        value: data.pendingQuotations,
        icon: "document",
        tone: "amber",
        open: (nav) => nav.navigate("QuotationList"),
      },
      {
        key: "enquiries",
        label: "Enquiries this month",
        value: data.enquiriesThisMonth,
        icon: "chat",
        tone: "green",
        hint: `${data.enquiriesThisWeek} this week`,
        open: (nav) => nav.navigate("EnquiryInbox"),
      },
    ],
    territories: manager
      ? data.territoryReports
          .map((row) => ({ id: row.territory.id, name: row.territory.name, value: row.revenue }))
          .filter((row) => row.value > 0)
          .sort((a, b) => b.value - a.value)
          .slice(0, 4)
      : [],
  };
}

async function accountsInsights(): Promise<HomeInsights> {
  const [outstanding, orders] = await Promise.all([
    api<InvoiceRecord[]>("/api/invoices/outstanding"),
    api<OrderRecord[]>("/api/orders"),
  ]);

  return {
    highlight: {
      label: "Receivables due",
      value: sum(outstanding, (row) => row.amountDue),
      format: "inrCompact",
      caption: `${outstanding.length} open invoices`,
    },
    stats: [
      {
        key: "open",
        label: "Open invoices",
        value: outstanding.length,
        icon: "invoice",
        tone: "orange",
        open: (nav) => nav.navigate("InvoiceList", { outstanding: true }),
      },
      {
        key: "overdue",
        label: "Overdue",
        value: count(outstanding, (row) => row.paymentStatus === "OVERDUE"),
        icon: "clock",
        tone: "amber",
        open: (nav) => nav.navigate("InvoiceList", { outstanding: true }),
      },
      {
        key: "partial",
        label: "Partially paid",
        value: count(outstanding, (row) => row.paymentStatus === "PARTIALLY_PAID"),
        icon: "check",
        tone: "green",
        open: (nav) => nav.navigate("InvoiceList", { outstanding: true }),
      },
      {
        key: "po",
        label: "Awaiting PO check",
        value: count(orders, (row) => row.status === "PENDING_PO_VERIFICATION"),
        icon: "document",
        tone: "blue",
        open: (nav) => nav.navigate("OrderList"),
      },
    ],
    territories: [],
  };
}

async function operationsInsights(): Promise<HomeInsights> {
  const orders = await api<OrderRecord[]>("/api/orders");
  const inMotion = count(orders, (row) => ACTIVE_ORDER.has(row.status));

  return {
    highlight: {
      label: "Orders in motion",
      value: inMotion,
      format: "integer",
      caption: "From PO to dispatch",
    },
    stats: [
      {
        key: "confirmed",
        label: "Awaiting production",
        value: count(orders, (row) => row.status === "CONFIRMED" || row.status === "PO_VERIFIED"),
        icon: "layers",
        tone: "blue",
        open: (nav) => nav.navigate("OrderList"),
      },
      {
        key: "production",
        label: "In production",
        value: count(orders, (row) => row.status === "IN_PRODUCTION"),
        icon: "factory",
        tone: "orange",
        open: (nav) => nav.navigate("ProductionBoard"),
      },
      {
        key: "ready",
        label: "Ready to dispatch",
        value: count(orders, (row) => row.status === "READY_TO_DISPATCH"),
        icon: "truck",
        tone: "amber",
        open: (nav) => nav.navigate("OrderList"),
      },
      {
        key: "dispatched",
        label: "Dispatched",
        value: count(orders, (row) => row.status === "DISPATCHED"),
        icon: "check",
        tone: "green",
        open: (nav) => nav.navigate("OrderList"),
      },
    ],
    territories: [],
  };
}

async function technicalInsights(): Promise<HomeInsights> {
  const quotations = await api<QuotationRecord[]>("/api/quotations");

  return {
    highlight: {
      label: "Quotations on file",
      value: quotations.length,
      format: "integer",
      caption: "Specs you can review",
    },
    stats: [
      {
        key: "pending",
        label: "Pending approval",
        value: count(quotations, (row) => row.status === "PENDING_APPROVAL"),
        icon: "clock",
        tone: "amber",
        open: (nav) => nav.navigate("QuotationList"),
      },
      {
        key: "negotiating",
        label: "In negotiation",
        value: count(quotations, (row) => row.status === "SENT" || row.status === "NEGOTIATING"),
        icon: "chat",
        tone: "blue",
        open: (nav) => nav.navigate("QuotationList"),
      },
      {
        key: "accepted",
        label: "Accepted",
        value: count(quotations, (row) => row.status === "ACCEPTED"),
        icon: "check",
        tone: "green",
        open: (nav) => nav.navigate("QuotationList"),
      },
      {
        key: "draft",
        label: "Drafts",
        value: count(quotations, (row) => row.status === "DRAFT"),
        icon: "document",
        tone: "neutral",
        open: (nav) => nav.navigate("QuotationList"),
      },
    ],
    territories: [],
  };
}

async function dealerInsights(): Promise<HomeInsights> {
  const [quotations, orders] = await Promise.all([
    api<QuotationRecord[]>("/api/quotations"),
    api<OrderRecord[]>("/api/orders"),
  ]);
  const live = orders.filter((row) => row.status !== "CANCELLED");

  return {
    highlight: {
      label: "Order value",
      value: sum(live, (row) => row.totalAmount),
      format: "inrCompact",
      caption: `${live.length} orders placed`,
    },
    stats: [
      {
        key: "quotes",
        label: "Open quotations",
        value: count(quotations, (row) => OPEN_QUOTATION.has(row.status)),
        icon: "document",
        tone: "amber",
        open: (nav) => nav.navigate("QuotationList"),
      },
      {
        key: "active",
        label: "Active orders",
        value: count(orders, (row) => ACTIVE_ORDER.has(row.status)),
        icon: "box",
        tone: "orange",
        open: (nav) => nav.navigate("OrderList"),
      },
      {
        key: "transit",
        label: "Dispatched",
        value: count(orders, (row) => row.status === "DISPATCHED"),
        icon: "truck",
        tone: "blue",
        open: (nav) => nav.navigate("OrderList"),
      },
      {
        key: "delivered",
        label: "Delivered",
        value: count(orders, (row) => row.status === "DELIVERED"),
        icon: "check",
        tone: "green",
        open: (nav) => nav.navigate("OrderList"),
      },
    ],
    territories: [],
  };
}

export function loadInsights(user: SessionUser): Promise<HomeInsights> {
  if (canViewDashboard(user.role)) return salesInsights(user);
  switch (user.role) {
    case "ACCOUNTS_TEAM":
      return accountsInsights();
    case "OPERATIONS_TEAM":
      return operationsInsights();
    case "TECHNICAL_TEAM":
      return technicalInsights();
    default:
      return dealerInsights();
  }
}

export function quickActionsFor(user: SessionUser | null): QuickActionDef[] {
  const browse: QuickActionDef = {
    key: "catalogue",
    label: "Catalogue",
    caption: "Rope constructions",
    icon: "layers",
    tone: "neutral",
    open: (nav) => nav.navigate("Products", { screen: "ProductList" }),
  };

  if (!user) {
    return [
      browse,
      {
        key: "enquire",
        label: "Request quote",
        caption: "Send a specification",
        icon: "document",
        tone: "orange",
        open: (nav) => nav.navigate("Products", { screen: "ProductList" }),
      },
      {
        key: "track",
        label: "My enquiries",
        caption: "Track responses",
        icon: "chat",
        tone: "blue",
        open: (nav) => nav.navigate("Enquiries"),
      },
      {
        key: "signin",
        label: "Sign in",
        caption: "Dealers and staff",
        icon: "user",
        tone: "green",
        open: (nav) => nav.navigate("Auth"),
      },
    ];
  }

  const role = user.role;
  const actions: QuickActionDef[] = [];
  const add = (condition: boolean, action: QuickActionDef) => {
    if (condition) actions.push(action);
  };

  add(role === "SALES_EXECUTIVE" || role === "SALES_HEAD" || role === "SUPER_ADMIN", {
    key: "new-quote",
    label: "New quotation",
    caption: "Price a requirement",
    icon: "plus",
    tone: "orange",
    open: (nav) => nav.navigate("CreateQuotation", {}),
  });
  add(role === "SALES_EXECUTIVE", {
    key: "visits",
    label: "Visit history",
    caption: "Field check-ins",
    icon: "pin",
    tone: "blue",
    open: (nav) => nav.navigate("VisitHistory"),
  });
  add(role === "SALES_EXECUTIVE" || role === "REGIONAL_SALES_MANAGER", {
    key: "follow-ups",
    label: "Follow-ups",
    caption: "Due this week",
    icon: "clock",
    tone: "amber",
    open: (nav) => nav.navigate("FollowUpList"),
  });
  add(role === "SALES_HEAD" || role === "DIRECTOR_MANAGEMENT" || role === "SUPER_ADMIN", {
    key: "approvals",
    label: "Approvals",
    caption: "Discounts to review",
    icon: "check",
    tone: "amber",
    open: (nav) => nav.navigate("PendingApprovals"),
  });
  add(role !== "CUSTOMER_DEALER", {
    key: "customers",
    label: "Customers",
    caption: "Accounts & history",
    icon: "users",
    tone: "blue",
    open: (nav) => nav.navigate("CustomerList"),
  });
  add(canViewDashboard(role), {
    key: "dashboard",
    label: "Dashboard",
    caption: "Full analytics",
    icon: "chart",
    tone: "green",
    open: (nav) => nav.navigate("Dashboard"),
  });
  add(role === "ACCOUNTS_TEAM" || role === "DIRECTOR_MANAGEMENT" || role === "SUPER_ADMIN", {
    key: "invoices",
    label: "Invoices",
    caption: "Bills & payments",
    icon: "invoice",
    tone: "orange",
    open: (nav) => nav.navigate("InvoiceList", {}),
  });
  add(role === "OPERATIONS_TEAM", {
    key: "production",
    label: "Production",
    caption: "Job board",
    icon: "factory",
    tone: "orange",
    open: (nav) => nav.navigate("ProductionBoard"),
  });
  add(role === "OPERATIONS_TEAM", {
    key: "stock",
    label: "Stock",
    caption: "Availability",
    icon: "layers",
    tone: "blue",
    open: (nav) => nav.navigate("Inventory"),
  });
  add(role !== "TECHNICAL_TEAM", {
    key: "orders",
    label: "Orders",
    caption: role === "CUSTOMER_DEALER" ? "Track deliveries" : "All orders",
    icon: "truck",
    tone: "neutral",
    open: (nav) => nav.navigate("OrderList"),
  });
  add(role === "TECHNICAL_TEAM" || role === "CUSTOMER_DEALER", {
    key: "quotations",
    label: "Quotations",
    caption: role === "CUSTOMER_DEALER" ? "Review offers" : "Spec reviews",
    icon: "document",
    tone: "amber",
    open: (nav) => nav.navigate("QuotationList"),
  });
  actions.push(browse);

  return actions.slice(0, 4);
}
