import { Role } from "../../api/client";
import { IconName } from "../../design/Icon";
import { MenuTone } from "../../components/menu/MenuTile";
import { RootStackParamList } from "../../navigation/types";

export type WorkHubRoute =
  | { name: "Notifications" }
  | { name: "Dashboard" }
  | { name: "Reports" }
  | { name: "CustomerList" }
  | { name: "QuotationList" }
  | { name: "CreateQuotation"; params: RootStackParamList["CreateQuotation"] }
  | { name: "PendingApprovals" }
  | { name: "OrderList" }
  | { name: "Inventory" }
  | { name: "ProductionBoard" }
  | { name: "InvoiceList"; params: RootStackParamList["InvoiceList"] }
  | { name: "OrderPipeline" }
  | { name: "TeamLeads" }
  | { name: "LeadList"; params: RootStackParamList["LeadList"] }
  | { name: "LeadForm" }
  | { name: "VisitHistory" }
  | { name: "FollowUpList" }
  | { name: "Performance" }
  | { name: "EnquiryInbox" };

export type WorkHubItem = {
  key: string;
  label: string;
  icon: IconName;
  tone: MenuTone;
  route: WorkHubRoute;
  badge?: "notifications" | "approvals";
};

const TONES = {
  purple: { bg: "#EEE8FF", fg: "#6D5BD0" },
  blue: { bg: "#E5F1FB", fg: "#3D7EA6" },
  amber: { bg: "#FFF2E0", fg: "#CC7A3E" },
  green: { bg: "#E7F6EC", fg: "#1D8A4E" },
  rose: { bg: "#FDECEC", fg: "#C4453B" },
  slate: { bg: "#F0F0EF", fg: "#6B6B6E" },
  orange: { bg: "#FCEBDD", fg: "#E8792F" },
} as const;

function isManager(role: Role) {
  return role === "SUPER_ADMIN" || role === "DIRECTOR_MANAGEMENT" || role === "SALES_HEAD" || role === "REGIONAL_SALES_MANAGER";
}

function isField(role: Role) {
  return role === "SALES_EXECUTIVE" || role === "REGIONAL_SALES_MANAGER";
}

export function departmentLabel(role: Role) {
  if (role === "SUPER_ADMIN" || role === "DIRECTOR_MANAGEMENT") return "MANAGEMENT";
  if (role === "TECHNICAL_TEAM") return "TECHNICAL";
  if (role === "ACCOUNTS_TEAM") return "ACCOUNTS";
  if (role === "OPERATIONS_TEAM") return "OPERATIONS";
  return "SALES";
}

export function canCreateQuotation(role: Role) {
  return role === "SALES_EXECUTIVE" || role === "SALES_HEAD" || role === "SUPER_ADMIN";
}

export function canSeePendingApprovals(role: Role) {
  return role === "SALES_HEAD" || role === "DIRECTOR_MANAGEMENT" || role === "SUPER_ADMIN";
}

export function workHubItems(role: Role): WorkHubItem[] {
  const manager = isManager(role);
  const field = isField(role);
  const items: WorkHubItem[] = [];

  items.push({
    key: "notifications",
    label: "Notifications",
    icon: "bell",
    tone: TONES.purple,
    route: { name: "Notifications" },
    badge: "notifications",
  });

  if (
    role === "SUPER_ADMIN" ||
    role === "DIRECTOR_MANAGEMENT" ||
    role === "SALES_HEAD" ||
    role === "REGIONAL_SALES_MANAGER" ||
    role === "SALES_EXECUTIVE"
  ) {
    items.push({
      key: "dashboard",
      label: "Dashboard",
      icon: "layers",
      tone: TONES.purple,
      route: { name: "Dashboard" },
    });
  }

  if (role !== "TECHNICAL_TEAM" && role !== "CUSTOMER_DEALER") {
    items.push({
      key: "reports",
      label: "Reports",
      icon: "chart",
      tone: TONES.blue,
      route: { name: "Reports" },
    });
  }

  if (role !== "CUSTOMER_DEALER") {
    items.push({
      key: "customers",
      label: "Customers",
      icon: "users",
      tone: TONES.amber,
      route: { name: "CustomerList" },
    });
  }

  if (
    role === "SALES_EXECUTIVE" ||
    role === "SALES_HEAD" ||
    role === "REGIONAL_SALES_MANAGER" ||
    role === "SUPER_ADMIN" ||
    role === "DIRECTOR_MANAGEMENT" ||
    role === "TECHNICAL_TEAM" ||
    role === "ACCOUNTS_TEAM"
  ) {
    items.push({
      key: "quotations",
      label: "Quotations",
      icon: "document",
      tone: TONES.green,
      route: { name: "QuotationList" },
    });
  }

  if (canCreateQuotation(role)) {
    items.push({
      key: "create-quotation",
      label: "Create quotation",
      icon: "plus",
      tone: TONES.orange,
      route: { name: "CreateQuotation", params: {} },
    });
  }

  if (canSeePendingApprovals(role)) {
    items.push({
      key: "pending-approvals",
      label: "Pending approvals",
      icon: "clock",
      tone: TONES.rose,
      route: { name: "PendingApprovals" },
      badge: "approvals",
    });
  }

  if (role !== "TECHNICAL_TEAM") {
    items.push({
      key: "orders",
      label: "Orders",
      icon: "box",
      tone: TONES.slate,
      route: { name: "OrderList" },
    });
  }

  if (role === "OPERATIONS_TEAM" || role === "SUPER_ADMIN" || role === "DIRECTOR_MANAGEMENT") {
    items.push({
      key: "stock",
      label: "Stock availability",
      icon: "factory",
      tone: TONES.blue,
      route: { name: "Inventory" },
    });
    items.push({
      key: "production",
      label: "Production jobs",
      icon: "factory",
      tone: TONES.orange,
      route: { name: "ProductionBoard" },
    });
  }

  if (role === "ACCOUNTS_TEAM" || role === "DIRECTOR_MANAGEMENT" || role === "SUPER_ADMIN") {
    items.push({
      key: "invoices",
      label: "Invoices",
      icon: "invoice",
      tone: TONES.green,
      route: { name: "InvoiceList", params: {} },
    });
    items.push({
      key: "outstanding",
      label: "Outstanding balances",
      icon: "invoice",
      tone: TONES.amber,
      route: { name: "InvoiceList", params: { outstanding: true } },
    });
  }

  if (role === "DIRECTOR_MANAGEMENT" || role === "SUPER_ADMIN" || role === "SALES_HEAD") {
    items.push({
      key: "pipeline",
      label: "Order pipeline",
      icon: "trend",
      tone: TONES.blue,
      route: { name: "OrderPipeline" },
    });
  }

  if (field || manager) {
    items.push({
      key: "leads",
      label: manager ? "Team leads" : "My leads",
      icon: "target",
      tone: TONES.purple,
      route: manager ? { name: "TeamLeads" } : { name: "LeadList", params: { mine: true } },
    });
  }

  if (field) {
    items.push({
      key: "field-lead",
      label: "New field lead",
      icon: "plus",
      tone: TONES.orange,
      route: { name: "LeadForm" },
    });
  }

  if (field || manager) {
    items.push({
      key: "visits",
      label: "My visits",
      icon: "pin",
      tone: TONES.blue,
      route: { name: "VisitHistory" },
    });
  }

  if (field) {
    items.push({
      key: "follow-ups",
      label: "Follow-ups",
      icon: "clock",
      tone: TONES.amber,
      route: { name: "FollowUpList" },
    });
  }

  if (manager) {
    items.push({
      key: "performance",
      label: "Territory performance",
      icon: "chart",
      tone: TONES.green,
      route: { name: "Performance" },
    });
  }

  if (role === "SALES_EXECUTIVE" || manager) {
    items.push({
      key: "enquiries",
      label: "Enquiry inbox",
      icon: "chat",
      tone: TONES.slate,
      route: { name: "EnquiryInbox" },
    });
  }

  return items;
}

export function primaryAction(role: Role): { label: string; caption: string; route: WorkHubRoute } {
  if (canCreateQuotation(role)) {
    return {
      label: "Create Quotation",
      caption: "Start a new quotation for a customer",
      route: { name: "CreateQuotation", params: {} },
    };
  }
  if (canSeePendingApprovals(role)) {
    return {
      label: "Pending approvals",
      caption: "Review quotations waiting for a decision",
      route: { name: "PendingApprovals" },
    };
  }
  if (role === "TECHNICAL_TEAM" || role === "ACCOUNTS_TEAM" || role === "REGIONAL_SALES_MANAGER") {
    return {
      label: role === "ACCOUNTS_TEAM" ? "Invoices" : "Quotations",
      caption: role === "ACCOUNTS_TEAM" ? "Open invoices and payments" : "Review quotations on file",
      route: role === "ACCOUNTS_TEAM" ? { name: "InvoiceList", params: {} } : { name: "QuotationList" },
    };
  }
  return {
    label: "Orders",
    caption: "Open the current order list",
    route: { name: "OrderList" },
  };
}
