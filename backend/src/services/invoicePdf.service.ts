import PDFDocument from "pdfkit";

export interface InvoicePdfLine {
  name: string;
  sku: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
}

export interface InvoicePdfInput {
  invoiceNumber: string;
  orderNumber: string;
  issuedAt: Date;
  dueDate: Date | null;
  currency: string;
  customerName: string;
  customerAddress: string | null;
  customerTaxId: string | null;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  paymentStatus: string;
  lines: InvoicePdfLine[];
}

function money(currency: string, value: number): string {
  return `${currency} ${value.toFixed(2)}`;
}

/**
 * Customer-facing invoice PDF. Amounts come from the frozen invoice snapshot,
 * not from current catalogue prices.
 */
export function buildInvoicePdf(input: InvoicePdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fillColor("#1F3A4D").fontSize(20).text("Orion Wire Ropes");
    doc.fillColor("#3E5561").fontSize(10).text("Manufacturing and trading  ·  Tax invoice");
    doc.moveDown(0.4);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor("#D7DEE2").stroke();
    doc.moveDown(0.8);

    doc.fillColor("#1C2B33").fontSize(14).text(`Invoice ${input.invoiceNumber}`);
    doc.fontSize(10).fillColor("#3E5561");
    doc.text(`Order ${input.orderNumber}`);
    doc.text(`Issued ${input.issuedAt.toISOString().slice(0, 10)}`);
    doc.text(`Due ${input.dueDate ? input.dueDate.toISOString().slice(0, 10) : "On receipt"}`);
    doc.moveDown(0.6);
    doc.fillColor("#1C2B33").fontSize(12).text("Bill to");
    doc.fontSize(10).fillColor("#3E5561").text(input.customerName);
    if (input.customerAddress) doc.text(input.customerAddress);
    if (input.customerTaxId) doc.text(`Tax ID ${input.customerTaxId}`);
    doc.moveDown(0.8);

    doc.fillColor("#1C2B33").fontSize(12).text("Line items");
    doc.moveDown(0.3);
    for (const line of input.lines) {
      if (doc.y > 700) doc.addPage();
      doc.fontSize(10).fillColor("#1C2B33").text(`${line.name} (${line.sku})`);
      doc.fontSize(9).fillColor("#3E5561").text(
        `${line.quantity} ${line.unit} × ${line.unitPrice.toFixed(2)} · discount ${line.discountPercent.toFixed(2)}% · ${line.lineTotal.toFixed(2)}`,
      );
      doc.moveDown(0.25);
    }

    doc.moveDown(0.4);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor("#D7DEE2").stroke();
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor("#1C2B33");
    doc.text(`Subtotal  ${money(input.currency, input.subtotal)}`, { align: "right" });
    doc.text(`Discount  ${money(input.currency, input.discountAmount)}`, { align: "right" });
    doc.text(`Tax  ${money(input.currency, input.taxAmount)}`, { align: "right" });
    doc.fontSize(12).text(`Total  ${money(input.currency, input.totalAmount)}`, { align: "right" });
    doc.fontSize(10).text(`Paid  ${money(input.currency, input.amountPaid)}`, { align: "right" });
    doc.text(`Balance due  ${money(input.currency, input.amountDue)}`, { align: "right" });
    doc.text(`Payment status  ${input.paymentStatus.replaceAll("_", " ")}`, { align: "right" });
    doc.moveDown(1);
    doc.fontSize(8).fillColor("#6B7C85").text("Amounts on this invoice are the frozen order totals at the time of invoicing.");
    doc.end();
  });
}
