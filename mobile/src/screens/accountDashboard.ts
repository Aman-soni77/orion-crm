import { Role, SessionUser } from "../api/client";

export type CustomerKind = "CUSTOMER" | "DEALER";

export function customerKind(user: SessionUser | null | undefined): CustomerKind | null {
  if (!user || user.role !== "CUSTOMER_DEALER") return null;
  const type = user.customer?.type;
  return type === "CUSTOMER" || type === "DEALER" ? type : null;
}

export function accountScreenTitle(user: SessionUser | null | undefined): string {
  if (!user) return "Account";
  switch (user.role) {
    case "SUPER_ADMIN":
      return "Super Admin Dashboard";
    case "DIRECTOR_MANAGEMENT":
      return "Director Dashboard";
    case "SALES_HEAD":
      return "Sales Head Dashboard";
    case "REGIONAL_SALES_MANAGER":
      return "Regional Sales Manager Dashboard";
    case "SALES_EXECUTIVE":
      return "Sales Executive Dashboard";
    case "TECHNICAL_TEAM":
      return "Technical Dashboard";
    case "ACCOUNTS_TEAM":
      return "Accounts Dashboard";
    case "OPERATIONS_TEAM":
      return "Operations Dashboard";
    case "CUSTOMER_DEALER": {
      const kind = customerKind(user);
      if (kind === "DEALER") return "Dealer Dashboard";
      if (kind === "CUSTOMER") return "Customer Dashboard";
      return "Customer / Dealer Dashboard";
    }
    default:
      return "Account";
  }
}

export function accountRoleBadge(user: SessionUser): string {
  if (user.role !== "CUSTOMER_DEALER") {
    const labels: Record<Exclude<Role, "CUSTOMER_DEALER">, string> = {
      SUPER_ADMIN: "SUPER ADMIN",
      DIRECTOR_MANAGEMENT: "DIRECTOR",
      SALES_HEAD: "SALES HEAD",
      REGIONAL_SALES_MANAGER: "REGIONAL SALES MANAGER",
      SALES_EXECUTIVE: "SALES EXECUTIVE",
      TECHNICAL_TEAM: "TECHNICAL",
      ACCOUNTS_TEAM: "ACCOUNTS",
      OPERATIONS_TEAM: "OPERATIONS",
    };
    return labels[user.role];
  }
  const kind = customerKind(user);
  if (kind === "DEALER") return "DEALER";
  if (kind === "CUSTOMER") return "CUSTOMER";
  return "CUSTOMER / DEALER";
}

export function accountDisplayName(user: SessionUser): string {
  return `${user.firstName} ${user.lastName}`.trim();
}
