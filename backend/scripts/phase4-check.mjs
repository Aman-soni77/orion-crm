const base = "http://localhost:4000";

async function login(email) {
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "Orion@12345" }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`login ${email}: ${body.error}`);
  return body.accessToken;
}

async function call(token, method, path, payload) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(payload !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  });
  const text = await response.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {
    // keep text
  }
  return { ok: response.ok, status: response.status, data };
}

function assert(name, condition, detail) {
  if (condition) console.log(`PASS ${name}`);
  else {
    console.log(`FAIL ${name} :: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
    process.exitCode = 1;
  }
}

async function uploadPo(token, orderId, poNumber) {
  const form = new FormData();
  form.append("poNumber", poNumber);
  form.append("file", new Blob(["%PDF-1.4 purchase order"], { type: "application/pdf" }), "po.pdf");
  const response = await fetch(`${base}/api/orders/${orderId}/po`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: form,
  });
  const data = await response.json();
  return { ok: response.ok, status: response.status, data };
}

async function acceptedQuotation(sales, customerId, productId, quantity, unitPrice) {
  const created = await call(sales, "POST", "/api/quotations", {
    customerId,
    validUntil: "2027-01-15",
    paymentTerms: "Net 15",
    deliveryTerms: "Ex-works",
    discountPercent: 0,
    lineItems: [{ productId, quantity, unitPrice, discountPercent: 0 }],
  });
  if (!created.ok) throw new Error(`create quotation ${JSON.stringify(created.data)}`);
  const sent = await call(sales, "POST", `/api/quotations/${created.data.id}/send`, {});
  if (!sent.ok) throw new Error(`send quotation ${JSON.stringify(sent.data)}`);
  const accepted = await call(sales, "POST", `/api/quotations/${created.data.id}/accept`, {});
  if (!accepted.ok) throw new Error(`accept quotation ${JSON.stringify(accepted.data)}`);
  return accepted.data;
}

const sales = await login("sales.west@orion.local");
const accounts = await login("accounts@orion.local");
const ops = await login("operations@orion.local");
const director = await login("director@orion.local");
const dealer = await login("dealer@orion.local");

const products = await call(sales, "GET", "/api/quotations/price-suggestions");
assert("price suggestions", products.ok && products.data.length > 2, products.data);
const stockProduct = products.data.find((item) => item.sku !== "WR-OG-6X36-24") ?? products.data[0];
const oilProduct = products.data.find((item) => item.sku === "WR-OG-6X36-24") ?? products.data[1];

const draft = await call(sales, "POST", "/api/quotations", {
  customerId: "seed-customer-oem",
  validUntil: "2027-01-15",
  lineItems: [{ productId: stockProduct.id, quantity: 10, unitPrice: 100, discountPercent: 0 }],
});
const rejected = await call(sales, "POST", `/api/orders/from-quotation/${draft.data.id}`, {});
assert("cannot convert unaccepted quotation", !rejected.ok && rejected.status === 409, rejected);

const quote = await acceptedQuotation(sales, "seed-customer-oem", stockProduct.id, 12, 140);
const order = await call(sales, "POST", `/api/orders/from-quotation/${quote.id}`, {});
assert("convert accepted quotation", order.ok && order.data.status === "PENDING_PO_VERIFICATION", order.data);
assert("frozen total matches quotation", order.data.totalAmount === quote.totalAmount, {
  order: order.data.totalAmount,
  quote: quote.totalAmount,
});
assert("frozen customer snapshot", order.data.customerSnapshot.name === "Deccan Crane Works", order.data.customerSnapshot);
assert("frozen line price", order.data.lineItems[0].unitPrice === 140, order.data.lineItems[0]);

const confirmEarly = await call(ops, "POST", `/api/orders/${order.data.id}/confirm`, {});
assert("confirm blocked without verified PO", !confirmEarly.ok && confirmEarly.status === 409, confirmEarly);

const uploaded = await uploadPo(sales, order.data.id, "PO-PHASE4-1");
assert("PO upload", uploaded.ok && uploaded.data.poNumber === "PO-PHASE4-1" && uploaded.data.poDocumentUrl, uploaded.data);

const salesVerify = await call(sales, "POST", `/api/orders/${order.data.id}/verify-po`, {});
assert("sales cannot verify PO", !salesVerify.ok && salesVerify.status === 403, salesVerify);

const verified = await call(accounts, "POST", `/api/orders/${order.data.id}/verify-po`, {});
assert("accounts verifies PO", verified.ok && verified.data.poVerifiedAt && verified.data.status === "PO_VERIFIED", verified.data);

const confirmed = await call(ops, "POST", `/api/orders/${order.data.id}/confirm`, {});
assert("confirm reserves stock", confirmed.ok && confirmed.data.lineItems[0].fulfillmentType === "STOCK", confirmed.data);
assert("confirmed status", confirmed.data.status === "CONFIRMED" || confirmed.data.status === "IN_PRODUCTION", confirmed.data.status);

const inventory = await call(ops, "GET", "/api/inventory");
assert("inventory visible", inventory.ok && inventory.data.length > 0, inventory.status);

const ready = await call(ops, "POST", `/api/orders/${order.data.id}/ready-to-dispatch`, {});
assert("ready to dispatch", ready.ok && ready.data.status === "READY_TO_DISPATCH", ready.data);

const dispatched = await call(ops, "POST", `/api/orders/${order.data.id}/dispatch`, {
  carrier: "Western Freight",
  trackingReference: "WF-1001",
  transportDetails: "Closed truck",
  dispatchedAt: "2026-12-12",
});
assert("dispatch recorded", dispatched.ok && dispatched.data.status === "DISPATCHED", dispatched.data);
assert("dispatch actor stored", dispatched.data.dispatches[0]?.carrier === "Western Freight", dispatched.data.dispatches);

const transit = await call(ops, "PATCH", `/api/orders/${order.data.id}/delivery`, { deliveryStatus: "IN_TRANSIT" });
assert("in transit", transit.ok && transit.data.dispatchStatus === "IN_TRANSIT", transit.data);
const delivered = await call(ops, "PATCH", `/api/orders/${order.data.id}/delivery`, { deliveryStatus: "DELIVERED" });
assert("delivered", delivered.ok && delivered.data.status === "DELIVERED", delivered.data);

const invoice = await call(accounts, "POST", `/api/orders/${order.data.id}/invoice`, {});
assert("invoice generated", invoice.ok && invoice.data.totalAmount === order.data.totalAmount, invoice.data);
assert("invoice pdf", Boolean(invoice.data.pdfUrl), invoice.data.pdfUrl);
assert("invoice unpaid", invoice.data.paymentStatus === "UNPAID" && invoice.data.amountDue === invoice.data.totalAmount, invoice.data);

const salesPay = await call(sales, "POST", `/api/invoices/${invoice.data.id}/payments`, {
  amount: 10,
  method: "UPI",
  reference: "UPI-1",
});
assert("sales cannot record payment", !salesPay.ok && salesPay.status === 403, salesPay);

const partialAmount = Math.round((invoice.data.totalAmount / 2) * 100) / 100;
const partial = await call(accounts, "POST", `/api/invoices/${invoice.data.id}/payments`, {
  amount: partialAmount,
  method: "BANK_TRANSFER",
  reference: "NEFT-1",
  paidAt: "2026-12-12",
});
assert("partial payment", partial.ok && partial.data.paymentStatus === "PARTIALLY_PAID", partial.data);
assert("running balance", partial.ok && Math.abs(partial.data.amountDue - (invoice.data.totalAmount - partialAmount)) < 0.02, partial.data);

const rest = await call(director, "POST", `/api/invoices/${invoice.data.id}/payments`, {
  amount: partial.data.amountDue,
  method: "CHEQUE",
  reference: "CHQ-9",
});
assert("director records remaining payment", rest.ok && rest.data.paymentStatus === "PAID" && rest.data.amountDue === 0, rest.data);

const dealerOrders = await call(dealer, "GET", "/api/orders");
assert("dealer sees own orders only", dealerOrders.ok && dealerOrders.data.every((item) => item.customerId === "seed-customer-dealer"), dealerOrders.data);

const dealerInvoice = await call(dealer, "GET", `/api/invoices/${invoice.data.id}`);
assert("dealer cannot read another customer invoice", !dealerInvoice.ok && dealerInvoice.status === 404, dealerInvoice);

const pipeline = await call(director, "GET", "/api/orders/pipeline");
assert("pipeline overview", pipeline.ok && Array.isArray(pipeline.data) && pipeline.data.some((row) => row.status === "DELIVERED"), pipeline.data);

await call(ops, "PATCH", `/api/inventory/${oilProduct.id}`, { availableQty: 20 });
const firstQuote = await acceptedQuotation(sales, "seed-customer-oem", oilProduct.id, 15, 640);
const secondQuote = await acceptedQuotation(sales, "seed-customer-oem", oilProduct.id, 15, 640);
const firstOrder = await call(sales, "POST", `/api/orders/from-quotation/${firstQuote.id}`, {});
const secondOrder = await call(sales, "POST", `/api/orders/from-quotation/${secondQuote.id}`, {});
await uploadPo(sales, firstOrder.data.id, "PO-STOCK-1");
await uploadPo(sales, secondOrder.data.id, "PO-STOCK-2");
await call(accounts, "POST", `/api/orders/${firstOrder.data.id}/verify-po`, {});
await call(accounts, "POST", `/api/orders/${secondOrder.data.id}/verify-po`, {});

const [firstConfirm, secondConfirm] = await Promise.all([
  call(ops, "POST", `/api/orders/${firstOrder.data.id}/confirm`, {}),
  call(ops, "POST", `/api/orders/${secondOrder.data.id}/confirm`, {}),
]);
const outcomes = [firstConfirm.data, secondConfirm.data];
const stockLines = outcomes.filter((item) => item.lineItems?.[0]?.fulfillmentType === "STOCK");
const productionLines = outcomes.filter((item) => item.lineItems?.[0]?.fulfillmentType === "CUSTOM_PRODUCTION");
assert("first reservation wins", stockLines.length === 1 && productionLines.length === 1, outcomes.map((item) => item.lineItems?.[0]));
assert(
  "insufficient stock falls back to production",
  productionLines[0]?.lineItems[0].stockNote?.includes("Insufficient stock") && productionLines[0]?.productionJobs?.length === 1,
  productionLines[0],
);

const jobOrder = productionLines[0];
const jobs = await call(ops, "GET", "/api/production-jobs");
const job = jobs.data.find((item) => item.order.id === jobOrder.id);
assert("production job queued", job?.status === "QUEUED", job);
const started = await call(ops, "PATCH", `/api/production-jobs/${job.id}`, { status: "IN_PROGRESS" });
assert("job in progress", started.ok && started.data.status === "IN_PROGRESS", started.data);
const completed = await call(ops, "PATCH", `/api/production-jobs/${job.id}`, { status: "COMPLETED" });
assert("job completed", completed.ok && completed.data.status === "COMPLETED", completed.data);
const readyProd = await call(ops, "POST", `/api/orders/${jobOrder.id}/ready-to-dispatch`, {});
assert("production order ready", readyProd.ok && readyProd.data.status === "READY_TO_DISPATCH", readyProd.data);

const outstanding = await call(accounts, "GET", "/api/invoices/outstanding");
assert("outstanding list", outstanding.ok && Array.isArray(outstanding.data), outstanding.status);

if (!process.exitCode) console.log("ALL PASSED");
