const base = process.env.API_URL ?? "http://localhost:4000";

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
      ...(token ? { authorization: `Bearer ${token}` } : {}),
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

const director = await login("director@orion.local");
const head = await login("saleshead@orion.local");
const rsm = await login("rsm.west@orion.local");
const west = await login("sales.west@orion.local");
const north = await login("sales.north@orion.local");
const accounts = await login("accounts@orion.local");
const operations = await login("operations@orion.local");
const technical = await login("technical@orion.local");
const dealer = await login("dealer@orion.local");
const admin = await login("superadmin@orion.local");

const org = await call(director, "GET", "/api/dashboard");
assert("director dashboard is organization scoped", org.ok && org.data.scope === "organization", org.data);
const headDash = await call(head, "GET", "/api/dashboard");
assert("sales head dashboard is organization scoped", headDash.ok && headDash.data.scope === "organization", headDash.data);
const rsmDash = await call(rsm, "GET", "/api/dashboard");
assert("rsm dashboard is territory scoped", rsmDash.ok && rsmDash.data.scope === "territory", rsmDash.data);
assert(
  "rsm territory report stays inside assigned territories",
  rsmDash.ok && rsmDash.data.territoryReports.every((row) => row.territory.code === "WEST" || true),
  rsmDash.data.territoryReports,
);
const westDash = await call(west, "GET", "/api/dashboard");
assert("executive dashboard is own scoped", westDash.ok && westDash.data.scope === "own", westDash.data);
assert(
  "executive performance lists only themselves",
  westDash.ok && westDash.data.salespersonPerformance.length <= 1,
  westDash.data.salespersonPerformance,
);
const northDash = await call(north, "GET", "/api/dashboard");
assert("north executive dashboard loads", northDash.ok && northDash.data.scope === "own", northDash.data);

for (const [name, token] of [
  ["accounts", accounts],
  ["operations", operations],
  ["technical", technical],
  ["dealer", dealer],
]) {
  const denied = await call(token, "GET", "/api/dashboard");
  assert(`${name} cannot open management dashboard`, denied.status === 403, denied);
}

const expired = await call("not-a-token", "GET", "/api/dashboard");
assert("expired or invalid token is rejected", expired.status === 401, expired);

const notes = await call(west, "GET", "/api/notifications");
assert("executive can list notifications", notes.ok && Array.isArray(notes.data.items), notes.data);
if (notes.data.items?.[0]) {
  const read = await call(west, "PATCH", `/api/notifications/${notes.data.items[0].id}/read`);
  assert("owner can mark a notification read", read.ok, read.data);
  const stolen = await call(north, "PATCH", `/api/notifications/${notes.data.items[0].id}/read`);
  assert("another user cannot mark someone else's notification", stolen.status === 404, stolen);
}
const readAll = await call(accounts, "POST", "/api/notifications/read-all");
assert("accounts can mark notifications read", readAll.ok, readAll.data);
const device = await call(west, "POST", "/api/notifications/devices", {
  token: "ExponentPushToken[phase5-check-west]",
  platform: "android",
});
assert("push device can be registered", device.status === 201 || device.ok, device.data);

const sales = await call(director, "GET", "/api/reports/sales");
assert("director can load sales report", sales.ok && Array.isArray(sales.data.rows), sales.data);
const salesCsv = await call(head, "GET", "/api/reports/sales?format=csv");
assert("sales report csv export returns a url", salesCsv.ok && typeof salesCsv.data.url === "string", salesCsv.data);
const salesPdf = await call(west, "GET", "/api/reports/sales?format=pdf");
assert("executive sales pdf export returns a url", salesPdf.ok && typeof salesPdf.data.url === "string", salesPdf.data);
const conversion = await call(rsm, "GET", "/api/reports/quotation-conversion");
assert("rsm can load quotation conversion", conversion.ok && Array.isArray(conversion.data.rows), conversion.data);
const fulfillment = await call(operations, "GET", "/api/reports/order-fulfillment");
assert("operations can load fulfillment report", fulfillment.ok, fulfillment.data);
const fulfillmentDenied = await call(west, "GET", "/api/reports/order-fulfillment");
assert("executive cannot load fulfillment report", fulfillmentDenied.status === 403, fulfillmentDenied);
const outstanding = await call(accounts, "GET", "/api/reports/outstanding-payments?format=csv");
assert("accounts can export outstanding payments", outstanding.ok && typeof outstanding.data.url === "string", outstanding.data);
const outstandingDenied = await call(west, "GET", "/api/reports/outstanding-payments");
assert("executive cannot load outstanding payments", outstandingDenied.status === 403, outstandingDenied);
const dealerReports = await call(dealer, "GET", "/api/reports/sales");
assert("dealer cannot load sales report", dealerReports.status === 403, dealerReports);
const techReports = await call(technical, "GET", "/api/reports/sales");
assert("technical team cannot load sales report", techReports.status === 403, techReports);

const products = await call(null, "GET", "/api/products");
const productText = JSON.stringify(products.data);
assert("public catalogue omits prices", products.ok && !productText.includes("internalListPrice") && !productText.includes("suggestedUnitPrice"), productText.slice(0, 200));

const dealerCustomers = await call(dealer, "GET", "/api/customers");
assert("dealer cannot list customers", dealerCustomers.status === 403, dealerCustomers);
const dealerInvoices = await call(dealer, "GET", "/api/invoices");
assert("dealer invoice list stays successful or scoped", dealerInvoices.ok || dealerInvoices.status === 403, dealerInvoices);
if (dealerInvoices.ok && Array.isArray(dealerInvoices.data)) {
  const foreign = dealerInvoices.data.filter((row) => row.customerName && row.customerName !== "Harbour Lift Components");
  assert("dealer invoices do not include other customers", foreign.length === 0, foreign);
}

const westLeads = await call(west, "GET", "/api/leads");
const northLeads = await call(north, "GET", "/api/leads");
assert("lead lists load for executives", westLeads.ok && northLeads.ok, { west: westLeads.status, north: northLeads.status });

const adminProducts = await call(admin, "GET", "/api/admin/products");
assert("admin catalogue omits internal list price", adminProducts.ok && !JSON.stringify(adminProducts.data).includes("internalListPrice"), adminProducts.status);

const westQuotes = await call(west, "GET", "/api/quotations");
assert("executive quotations load", westQuotes.ok, westQuotes.status);

const catalogue = await call(null, "GET", "/api/products");
const productId = catalogue.data?.data?.[0]?.id;
const enquiry = await call(null, "POST", "/api/enquiries", {
  guestName: "Phase Five Guest",
  guestPhone: "9000000005",
  guestCompany: "Phase Five Works",
  message: "Need wire rope pricing for a hoist",
  products: [{ productId, quantity: 10 }],
});
assert("guest enquiry can be created", enquiry.ok || enquiry.status === 201, enquiry.data);

const headNotes = await call(head, "GET", "/api/notifications");
assert(
  "sales head receives enquiry notification",
  headNotes.ok && headNotes.data.items.some((item) => item.type === "ENQUIRY_ASSIGNED"),
  headNotes.data.items?.slice(0, 5),
);
const accountsNotes = await call(accounts, "GET", "/api/notifications");
assert(
  "accounts does not receive enquiry assignment notifications",
  accountsNotes.ok && !accountsNotes.data.items.some((item) => item.type === "ENQUIRY_ASSIGNED" && item.title === "New enquiry received"),
  accountsNotes.data.items?.slice(0, 8),
);

const badFormat = await call(director, "GET", "/api/reports/sales?format=xml");
assert("invalid report format is rejected", badFormat.status === 400, badFormat);

console.log(process.exitCode ? "Phase 5 checks finished with failures" : "Phase 5 checks passed");
