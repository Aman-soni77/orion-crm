export type OrderActionRole =
  | "SUPER_ADMIN"
  | "DIRECTOR_MANAGEMENT"
  | "SALES_HEAD"
  | "REGIONAL_SALES_MANAGER"
  | "SALES_EXECUTIVE"
  | "TECHNICAL_TEAM"
  | "ACCOUNTS_TEAM"
  | "OPERATIONS_TEAM"
  | "CUSTOMER_DEALER";

export interface OrderActionState {
  status: string;
  poNumber?: string | null;
  poDocumentUrl?: string | null;
  poVerifiedAt?: string | null;
  dispatchStatus?: string | null;
  confirmedAt?: string | null;
  invoices?: unknown[];
}

const RECORD_PO_ROLES: OrderActionRole[] = [
  "SALES_EXECUTIVE",
  "SALES_HEAD",
  "ACCOUNTS_TEAM",
  "OPERATIONS_TEAM",
  "SUPER_ADMIN",
];
const VERIFY_PO_ROLES: OrderActionRole[] = ["ACCOUNTS_TEAM", "SUPER_ADMIN"];
const CONFIRM_ROLES: OrderActionRole[] = [
  "SALES_EXECUTIVE",
  "SALES_HEAD",
  "ACCOUNTS_TEAM",
  "OPERATIONS_TEAM",
  "SUPER_ADMIN",
];
const READY_ROLES: OrderActionRole[] = ["OPERATIONS_TEAM", "SALES_HEAD", "SUPER_ADMIN"];
const DISPATCH_ROLES: OrderActionRole[] = ["OPERATIONS_TEAM", "SUPER_ADMIN"];
const INVOICE_ROLES: OrderActionRole[] = ["ACCOUNTS_TEAM", "DIRECTOR_MANAGEMENT", "SALES_HEAD", "SUPER_ADMIN"];

const CONFIRMED_OR_LATER = ["CONFIRMED", "IN_PRODUCTION", "READY_TO_DISPATCH", "DISPATCHED", "DELIVERED"];

export function orderActions(role: OrderActionRole | undefined, order: OrderActionState) {
  const hasRole = (roles: OrderActionRole[]) => Boolean(role && roles.includes(role));
  const invoiceExists = Boolean(order.invoices?.length);

  return {
    recordPurchaseOrder:
      hasRole(RECORD_PO_ROLES) &&
      order.status !== "CANCELLED" &&
      !CONFIRMED_OR_LATER.includes(order.status),
    verifyPurchaseOrder:
      hasRole(VERIFY_PO_ROLES) &&
      (order.status === "PENDING_PO_VERIFICATION" || order.status === "DRAFT") &&
      Boolean(order.poNumber) &&
      Boolean(order.poDocumentUrl) &&
      !order.poVerifiedAt,
    confirmOrder: hasRole(CONFIRM_ROLES) && order.status === "PO_VERIFIED" && Boolean(order.poVerifiedAt),
    markReadyToDispatch:
      hasRole(READY_ROLES) && (order.status === "CONFIRMED" || order.status === "IN_PRODUCTION"),
    recordDispatch: hasRole(DISPATCH_ROLES) && order.status === "READY_TO_DISPATCH",
    markInTransit: hasRole(DISPATCH_ROLES) && order.dispatchStatus === "DISPATCHED",
    markDelivered:
      hasRole(DISPATCH_ROLES) && (order.dispatchStatus === "IN_TRANSIT" || order.dispatchStatus === "DISPATCHED"),
    generateInvoice: hasRole(INVOICE_ROLES) && !invoiceExists && CONFIRMED_OR_LATER.includes(order.status),
  };
}
