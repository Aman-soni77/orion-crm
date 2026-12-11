import PDFDocument from "pdfkit";

export interface QuotationPdfLine {
  name: string;
  spec: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
}

export interface QuotationPdfInput {
  quotationNumber: string;
  version: number;
  issuedAt: Date;
  validUntil: Date | null;
  currency: string;
  paymentTerms: string | null;
  deliveryTerms: string | null;
  notes: string | null;
  discountPercent: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  customer: {
    companyName: string;
    legalName: string | null;
    email: string | null;
    phone: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    country: string;
    taxId: string | null;
  };
  lines: QuotationPdfLine[];
}

function money(currency: string, value: number): string {
  return `${currency} ${value.toFixed(2)}`;
}

function formatDate(value: Date | null): string {
  if (!value) return "Not set";
  return value.toISOString().slice(0, 10);
}

/**
 * Builds a customer-facing quotation PDF.
 * Product name and specification are live catalogue values.
 * Prices are the amounts frozen on the quotation at generation time.
 * Internal cost basis is never written into the document.
 */
export function buildQuotationPdf(input: QuotationPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fillColor("#1F3A4D").fontSize(20).text("Orion Wire Ropes", { continued: false });
    doc.fillColor("#3E5561").fontSize(10).text("Manufacturing and trading  ·  Quotation");
    doc.moveDown(0.4);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor("#D7DEE2").stroke();
    doc.moveDown(0.8);

    doc.fillColor("#1C2B33").fontSize(14).text(`Quotation ${input.quotationNumber}`);
    doc.fontSize(10).fillColor("#3E5561");
    doc.text(`Version ${input.version}`);
    doc.text(`Issued ${formatDate(input.issuedAt)}`);
    doc.text(`Valid until ${formatDate(input.validUntil)}`);
    doc.moveDown(0.8);

    doc.fillColor("#1C2B33").fontSize(12).text("Customer");
    doc.fontSize(10).fillColor("#3E5561");
    doc.text(input.customer.companyName);
    if (input.customer.legalName) doc.text(input.customer.legalName);
    const address = [
      input.customer.addressLine1,
      input.customer.addressLine2,
      [input.customer.city, input.customer.state, input.customer.postalCode].filter(Boolean).join(", "),
      input.customer.country,
    ]
      .filter(Boolean)
      .join("\n");
    if (address) doc.text(address);
    if (input.customer.email) doc.text(input.customer.email);
    if (input.customer.phone) doc.text(input.customer.phone);
    if (input.customer.taxId) doc.text(`Tax ID ${input.customer.taxId}`);
    doc.moveDown(0.8);

    doc.fillColor("#1C2B33").fontSize(12).text("Line items");
    doc.moveDown(0.3);

    const startX = 48;
    const columns = [startX, 250, 310, 370, 430, 490];
    const headerY = doc.y;
    doc.fontSize(8).fillColor("#1F3A4D");
    doc.text("Product", columns[0], headerY, { width: 195 });
    doc.text("Qty", columns[1], headerY, { width: 55 });
    doc.text("Unit price", columns[2], headerY, { width: 55 });
    doc.text("Disc %", columns[3], headerY, { width: 50 });
    doc.text("Amount", columns[4], headerY, { width: 70 });
    doc.moveDown(0.6);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor("#D7DEE2").stroke();
    doc.moveDown(0.3);

    for (const line of input.lines) {
      if (doc.y > 720) doc.addPage();
      const y = doc.y;
      doc.fontSize(8).fillColor("#1C2B33").text(line.name, columns[0], y, { width: 195 });
      const nameBottom = doc.y;
      doc.fillColor("#6B7C85").text(line.spec, columns[0], nameBottom, { width: 195 });
      const blockBottom = doc.y;
      doc.fillColor("#1C2B33");
      doc.text(`${line.quantity} ${line.unit}`, columns[1], y, { width: 55 });
      doc.text(line.unitPrice.toFixed(2), columns[2], y, { width: 55 });
      doc.text(line.discountPercent > 0 ? line.discountPercent.toFixed(2) : "—", columns[3], y, { width: 50 });
      doc.text(line.lineTotal.toFixed(2), columns[4], y, { width: 70 });
      doc.y = Math.max(blockBottom, y + 22) + 6;
    }

    doc.moveDown(0.4);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor("#D7DEE2").stroke();
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor("#1C2B33");
    doc.text(`Subtotal  ${money(input.currency, input.subtotal)}`, { align: "right" });
    doc.text(`Discount  ${money(input.currency, input.discountAmount)} (${input.discountPercent.toFixed(2)}% overall)`, {
      align: "right",
    });
    if (input.taxAmount > 0) doc.text(`Tax  ${money(input.currency, input.taxAmount)}`, { align: "right" });
    doc.fontSize(12).text(`Total  ${money(input.currency, input.totalAmount)}`, { align: "right" });
    doc.moveDown(0.8);

    doc.fontSize(12).fillColor("#1C2B33").text("Terms");
    doc.fontSize(10).fillColor("#3E5561");
    doc.text(`Payment: ${input.paymentTerms || "As agreed"}`);
    doc.text(`Delivery: ${input.deliveryTerms || "As agreed"}`);
    doc.text(`Validity: ${formatDate(input.validUntil)}`);
    if (input.notes) {
      doc.moveDown(0.3);
      doc.text(`Notes: ${input.notes}`);
    }

    doc.moveDown(1.2);
    doc.fontSize(8).fillColor("#6B7C85").text("Prices shown are the quoted customer prices. This document is valid until the date above.");
    doc.end();
  });
}
