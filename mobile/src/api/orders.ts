export interface OrderLine {
  id: string;
  productName: string;
  productSku: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
  fulfillmentType: "STOCK" | "CUSTOM_PRODUCTION" | null;
  reservedQuantity: number;
  stockNote: string | null;
  productionJob: { id: string; jobNumber: string; status: string; quantity: number } | null;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  orderId: string;
  orderNumber: string | null;
  customerName: string | null;
  paymentStatus: string;
  currency: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  pdfUrl: string | null;
  lines: { id: string; productName: string | null; quantity: number; unitPrice: number; lineTotal: number }[];
  payments: { id: string; amount: number; method: string; reference: string | null; paidAt: string | null }[];
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  quotationId: string;
  quotationNumber: string;
  customer: { id: string; companyName: string; city: string | null };
  customerSnapshot: { name: string | null; address: string | null; city: string | null };
  fulfillmentType: string;
  status: string;
  dispatchStatus: string;
  paymentStatus: string;
  poNumber: string | null;
  poDocumentUrl: string | null;
  poVerifiedAt: string | null;
  currency: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  lineItems: OrderLine[];
  productionJobs: { id: string; jobNumber: string; status: string }[];
  dispatches: {
    id: string;
    dispatchedAt: string;
    carrier: string;
    trackingReference: string | null;
    transportDetails: string | null;
    deliveryStatus: string;
  }[];
  invoices: InvoiceRecord[];
  salesOrder: { salesOrderNumber: string } | null;
}

export interface InventoryRow {
  id: string;
  productId: string;
  product: { id: string; sku: string; name: string; unit: string };
  availableQty: number;
  reservedQty: number;
  freeQty: number;
}

export interface ProductionJobRow {
  id: string;
  jobNumber: string;
  status: "QUEUED" | "IN_PROGRESS" | "COMPLETED";
  quantity: number;
  notes: string | null;
  order: { id: string; orderNumber: string; status: string; customerName: string | null };
  line: { id: string; productName: string | null; productSku: string | null; quantity: number };
}

export interface PipelineRow {
  status: string;
  count: number;
  value: number;
}

export function money(currency: string, value: number) {
  return `${currency} ${value.toFixed(2)}`;
}

export function label(value: string) {
  return value.replaceAll("_", " ");
}
