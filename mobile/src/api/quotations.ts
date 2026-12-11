export type QuotationStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "SENT"
  | "NEGOTIATING"
  | "APPROVED"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED";

export interface QuotationLine {
  id: string;
  productId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  lineTotal: number;
  product: { id: string; sku: string; name: string; spec: string; unit: string };
}

export interface QuotationRecord {
  id: string;
  quotationNumber: string;
  currentVersion: number;
  status: QuotationStatus;
  customerId: string;
  leadId: string | null;
  customer: { id: string; companyName: string; city: string | null; email: string | null; phone: string | null };
  lead: { id: string; leadNumber: string; title: string | null } | null;
  order?: { id: string; orderNumber: string; status: string } | null;
  createdBy: { id: string; firstName: string; lastName: string; role: string };
  discountPercent: number;
  maxDiscountPercent: number;
  requiresApproval: boolean;
  approvedAt: string | null;
  approvedDiscountPercent: number | null;
  approvalComment: string | null;
  validUntil: string | null;
  paymentTerms: string | null;
  deliveryTerms: string | null;
  notes: string | null;
  currency: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  pdfUrl: string | null;
  pdfGeneratedAt: string | null;
  lineItems: QuotationLine[];
  revisions: {
    id: string;
    fieldName: string;
    oldValue: string | null;
    newValue: string | null;
    reason: string | null;
    changedAt: string;
    changedBy: { firstName: string; lastName: string; role: string };
  }[];
  approvals: {
    id: string;
    decision: string;
    discountPercent: number;
    maxLineDiscountPercent: number;
    thresholdPercent: number;
    comment: string | null;
    createdAt: string;
    actor: { firstName: string; lastName: string; role: string };
  }[];
  counterOffers: {
    id: string;
    note: string | null;
    overallProposedTotal: number | null;
    overallDiscountPercent: number | null;
    createdAt: string;
    submittedBy: { firstName: string; lastName: string; role: string };
  }[];
}

export interface PriceSuggestion {
  id: string;
  sku: string;
  name: string;
  unit: string;
  spec: string;
  minOrderQty: number | null;
  suggestedUnitPrice: number | null;
}

export function formatMoney(currency: string, value: number) {
  return `${currency} ${value.toFixed(2)}`;
}

export function statusLabel(status: string) {
  return status.replaceAll("_", " ");
}
