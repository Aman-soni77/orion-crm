# Orion

B2B mobile commerce for a wire rope manufacturing and trading business.

## Layout

- `backend/` — Express, TypeScript, Prisma, PostgreSQL
- `mobile/` — Expo React Native app

## Environment variables

Copy `backend/.env.example` to `backend/.env`. Copy `mobile/.env.example` to `mobile/.env` when the default API address is wrong for the device.

### Backend

| Variable | Required | Example | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | Required | `postgresql://orion:orion_dev_password@127.0.0.1:5432/orion?schema=public` | PostgreSQL connection |
| `PORT` | Optional | `4000` | API listen port. Defaults to 4000 |
| `NODE_ENV` | Optional | `development` | `production` hides internal error details |
| `JWT_ACCESS_SECRET` | Required outside local development | `dev-access-secret-change-me` | Access token signing secret. A development fallback exists |
| `JWT_REFRESH_SECRET` | Required outside local development | `dev-refresh-secret-change-me` | Refresh token signing secret. A development fallback exists |
| `JWT_ACCESS_EXPIRES_IN` | Optional | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | Optional | `7d` | Refresh token lifetime |
| `CORS_ORIGIN` | Optional | `http://localhost:8084` | Comma-separated browser origins. Empty allows local clients |
| `PUBLIC_BASE_URL` | Optional | `http://localhost:4000` | Base URL for locally stored files |
| `S3_ENDPOINT` | Optional | `https://<account>.r2.cloudflarestorage.com` | S3-compatible endpoint |
| `S3_REGION` | Optional | `auto` | Storage region |
| `S3_BUCKET` | Optional | `orion-files` | When empty, uploads stay under `backend/uploads` |
| `S3_ACCESS_KEY_ID` | Optional | `example-access-key` | Storage access key |
| `S3_SECRET_ACCESS_KEY` | Optional | `example-secret-key` | Storage secret |
| `S3_PUBLIC_BASE_URL` | Optional | `https://files.example.com` | Public URL prefix for stored objects |
| `S3_FORCE_PATH_STYLE` | Optional | `true` | Path-style addressing for R2 and local S3 gateways |
| `EXPO_ACCESS_TOKEN` | Optional | `` | Sent to Expo push when set |

### Mobile

| Variable | Required | Example | Purpose |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | Optional | `http://localhost:4000` | API address used by the app |

## Assumptions

- Money is stored in INR unless a record sets another currency.
- A guest is an unauthenticated caller. Guests can browse active products and submit enquiries.
- Self-registration creates a customer account. Dealer accounts are created by staff.
- Catalogue responses omit prices. Prices belong on quotations in an authenticated, assigned context.
- A quotation discount strictly greater than `quotation.discount_approval_threshold_percent` (seeded at 10) requires manager approval. The threshold is stored in `business_rules`.
- Quotation price changes are append-only rows in `quotation_revisions`.
- An order can move to confirmed only after purchase-order verification is recorded.
- When S3 credentials are absent, uploads are written to `backend/uploads`.

## Local database

PostgreSQL 19 is not installed system-wide on this machine, so development uses the portable binaries under `.local/pgsql`.

```powershell
cd backend
npm run db:setup
npx prisma migrate dev
npx prisma db seed
npm run dev
```

The API listens on `http://localhost:4000`.

Seed users use the password `Orion@12345`:

- `superadmin@orion.local`
- `director@orion.local`
- `saleshead@orion.local`
- `rsm.west@orion.local`
- `sales.west@orion.local`
- `technical@orion.local`
- `accounts@orion.local`
- `operations@orion.local`
- `dealer@orion.local`

## Mobile app

```powershell
cd mobile
npm start
```

Set `EXPO_PUBLIC_API_URL` when the device cannot reach `localhost` or `10.0.2.2`.

## Phase 1 API

- `POST /api/auth/login`, `/register`, `/refresh`, `/logout`, `GET /api/auth/me`
- `GET /api/products`, `/api/products/filters`, `/api/products/categories`, `/api/products/:id`
- `GET/POST/PATCH/DELETE /api/admin/products` with RBAC
- `POST /api/enquiries` for guests and signed-in users
- `GET /api/enquiries` and `GET /api/enquiries/:id` for authenticated roles with `enquiries.read`
- `GET/PATCH /api/admin/business-rules`

## Phase 2

Customer management, leads, and field visits are available to signed-in staff. Apply the migration and refresh seed data before testing:

```powershell
cd backend
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

Lead status moves through `NEW`, `ASSIGNED`, `IN_PROGRESS`, and then `CONVERTED` or `LOST`. A salesperson can create a field lead without an enquiry. Converting an enquiry creates or links a customer and opens a lead.

Sales executives see customers and leads assigned to them or belonging to their territories. Regional managers see records in their assigned territories. These limits are enforced by the API.

Visit check-in stores latitude, longitude, and timestamp. Check-out is rejected with status 409 when the visit has no check-in. If location permission is denied, the app shows an error and stays on the visit screen.

After signing in as staff, open the Sales tab.

- `sales.west@orion.local` can open My leads, create a field lead, start a GPS visit, save a meeting report, and review follow-ups.
- `rsm.west@orion.local` sees West territory leads and the performance summary.
- `saleshead@orion.local` and `director@orion.local` can open team leads and territory performance.
- `sales.north@orion.local` is seeded in the North territory so scope checks can be compared with the West accounts.

All seed users still use the password `Orion@12345`.

### Phase 2 API

- `GET/POST /api/customers`, `GET/PATCH/DELETE /api/customers/:id`, `GET /api/customers/:id/history`
- `GET/POST /api/leads`, `GET/PATCH /api/leads/:id`, `POST /api/leads/:id/assign`
- `POST /api/enquiries/:id/convert`
- `GET/POST /api/visits`, `POST /api/visits/check-in`, `POST /api/visits/:id/check-in`, `POST /api/visits/:id/check-out`, `PATCH /api/visits/:id/report`
- `GET/POST /api/follow-ups`, `PATCH /api/follow-ups/:id/complete`
- `GET /api/directory/salespeople`, `GET /api/directory/territories`
- `GET /api/reports/sales-performance` for Sales Head, Regional Sales Manager, Director, and Super Admin

## Phase 3

Quotations, negotiation, discount approval, and PDF generation are available after the Phase 3 migrations and a seed refresh:

```powershell
cd backend
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

`prisma migrate deploy` applies `20261211093000_phase3_quotations` and `20261211100000_quotation_line_active`. Re-run the seed so dealer accounts receive `quotations.read`.

A quotation is created as a draft for a customer, with an optional lead. Each line stores product, quantity, unit price, and discount percent. Header fields are validity date, payment terms, delivery terms, and notes.

A line discount, the overall discount, or the effective discount strictly greater than `quotation.discount_approval_threshold_percent` (seeded at 10) requires approval before the quotation can move to `SENT`. Submit it for approval to place it in `PENDING_APPROVAL`. A Sales Head or Director can approve or reject with a comment. The approval log records the actor, time, discount level, and threshold. The creator cannot approve their own quotation, and a Sales Executive cannot approve a discount above the threshold.

Status moves through `DRAFT`, `SENT`, `NEGOTIATING`, `APPROVED`, and then `ACCEPTED` or `REJECTED`. A quotation whose validity date has passed becomes `EXPIRED` while it is sent, negotiating, approved, or waiting for approval. `PENDING_APPROVAL` is the holding status used by the approval queue.

A customer, or a salesperson recording the customer's offer, can submit a counter-offer on a sent quotation with a proposed price per line or an overall total. The quotation moves to `NEGOTIATING`. Every price change inserts a `quotation_revisions` row and a version snapshot. Previous prices are never overwritten without that history. Draft line edits keep the original line rows so the revision history stays linked.

PDF generation uses the current product name and specification, and the prices frozen on the quotation. The document shows customer-facing prices and discounts only. The file is stored in S3 or R2 when those credentials are set, otherwise under `backend/uploads/quotations`, and the URL is saved on the quotation.

After signing in, open the Sales tab.

- `sales.west@orion.local` can create a quotation for Harbour Lift Components or Deccan Crane Works, save a draft, send a quotation within the threshold, and record a counter-offer.
- `saleshead@orion.local` and `director@orion.local` can open Pending approvals, then approve or reject with a comment.
- `dealer@orion.local` can open My quotations from Account, submit a counter-offer, and accept or reject a sent quotation.
- `sales.north@orion.local` cannot open a West territory quotation.

Suggested unit prices are available only to signed-in quotation writers at `GET /api/quotations/price-suggestions`. Catalogue responses still omit prices.

All seed users still use the password `Orion@12345`.

### Phase 3 API

- `GET/POST /api/quotations`, `GET/PATCH /api/quotations/:id`
- `GET /api/quotations/price-suggestions`, `GET /api/quotations/approval-rule`
- `GET /api/quotations/pending-approvals`
- `POST /api/quotations/:id/submit-approval`, `/approve`, `/reject-approval`, `/send`
- `POST /api/quotations/:id/counter-offers`, `/mark-approved`, `/accept`, `/reject`
- `POST /api/quotations/:id/pdf`

## Phase 4

Order management is available after the Phase 4 migration and a seed refresh:

```powershell
cd backend
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

`prisma migrate deploy` applies `20261211153000_phase4_orders`. Re-run the seed so roles receive the order and invoice permissions, and so each product gets a stock record. Most products start with 250 units available. `WR-OG-6X36-24` starts with 20 units so competing reservations can be checked.

An order can be created only from an accepted quotation. Conversion copies the customer details, line items, negotiated prices, and totals into the order. Later catalogue price changes do not rewrite those amounts. The same frozen totals are copied onto the invoice, and the invoice total must match the order total.

A purchase order number and customer PO document must be recorded before Accounts can verify the PO. An order cannot move to `CONFIRMED` until `poVerifiedAt`, `poVerifiedById`, and the PO number are present.

On confirmation, each line tries to reserve its full quantity. Inventory rows are locked so the first order to reserve wins. If free stock is not enough, the line is marked custom production, the shortage is recorded on the line, and a production job is created as `QUEUED`. Operations moves jobs through `IN_PROGRESS` and `COMPLETED`. When every line is reserved or its production job is completed, the order can move to `READY_TO_DISPATCH`.

Dispatch records the date, carrier, transport details, tracking reference, and the user who dispatched it. Delivery status moves from `DISPATCHED` to `IN_TRANSIT` to `DELIVERED`.

Invoices support partial payments. The running balance is `amountDue`. Payment status is `UNPAID`, `PARTIALLY_PAID`, or `PAID`. Only Accounts Team or Director can record a payment.

After signing in, open the Sales tab, or Account for a dealer.

- `sales.west@orion.local` can convert an accepted quotation to an order and upload the customer PO.
- `accounts@orion.local` can verify the PO, generate an invoice, record payments, and review outstanding balances.
- `operations@orion.local` can confirm a verified order, review stock, update production jobs, mark the order ready, record dispatch, and update delivery status.
- `director@orion.local` can open the order pipeline and record a payment.
- `dealer@orion.local` can open My orders from Account, follow delivery status, and download an invoice.

All seed users still use the password `Orion@12345`.

### Phase 4 API

- `GET /api/orders`, `GET /api/orders/pipeline`, `GET /api/orders/:id`
- `POST /api/orders/from-quotation/:quotationId`
- `POST /api/orders/:id/po` with `poNumber` and a `file` upload
- `POST /api/orders/:id/verify-po`, `POST /api/orders/:id/confirm`
- `POST /api/orders/:id/ready-to-dispatch`, `POST /api/orders/:id/dispatch`, `PATCH /api/orders/:id/delivery`
- `POST /api/orders/:id/invoice`
- `GET /api/inventory`, `PATCH /api/inventory/:productId`
- `GET /api/production-jobs`, `PATCH /api/production-jobs/:id`
- `GET /api/invoices`, `GET /api/invoices/outstanding`, `GET /api/invoices/:id`
- `POST /api/invoices/:id/pdf`, `POST /api/invoices/:id/payments`

## Phase 5

Reports, the management dashboard, and notifications are available after the Phase 5 migration:

```powershell
cd backend
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

`prisma migrate deploy` applies `20261211160000_phase5_notifications`.

The dashboard reads existing customers, enquiries, leads, quotations, orders, and visits. Director, Sales Head, and Super Admin see organization figures. A Regional Sales Manager sees assigned territories. A Sales Executive sees their own figures. Other roles receive 403.

Revenue compares confirmed order totals for the current month with the previous month. Pending quotations are those in `PENDING_APPROVAL`, `SENT`, or `NEGOTIATING`.

Notifications are stored for the signed-in user and can be marked read one at a time or all at once. Expo push is sent to registered devices. A push failure does not roll back the business action. Each notification type is limited to the roles that should receive it. Follow-up reminders are created when the notification list is opened, once per follow-up per day.

Reports return JSON by default. `format=csv` or `format=pdf` stores the export and returns a URL.

After signing in, open the Sales tab, or Account for notifications.

- `director@orion.local` and `saleshead@orion.local` can open Dashboard, Notifications, and Reports.
- `rsm.west@orion.local` sees West territory dashboard figures.
- `sales.west@orion.local` sees their own dashboard figures and can export sales and quotation conversion reports.
- `accounts@orion.local` can export outstanding payments and cannot open the management dashboard.
- `operations@orion.local` can export the order fulfillment report.
- `dealer@orion.local` can open Notifications from Account.

All seed users still use the password `Orion@12345`.

### Phase 5 API

- `GET /api/dashboard`
- `GET /api/notifications`
- `POST /api/notifications/devices` with `token` and optional `platform`
- `POST /api/notifications/read-all`
- `PATCH /api/notifications/:id/read`
- `GET /api/reports/sales` with optional `territoryId`, `salespersonId`, `from`, `to`, and `format`
- `GET /api/reports/quotation-conversion` with optional `from`, `to`, and `format`
- `GET /api/reports/order-fulfillment` with optional `from`, `to`, and `format`
- `GET /api/reports/outstanding-payments` with optional `format`

## What's built

- Phase 1: authentication, refresh tokens, role permissions, product catalogue without public prices, guest and signed-in enquiries, and business-rule administration.
- Phase 2: customers, leads, enquiry conversion, GPS visit check-in and check-out, follow-ups, and territory-scoped sales performance.
- Phase 3: quotations, discount approval, negotiation history, customer accept or reject, and quotation PDFs.
- Phase 4: orders from accepted quotations, purchase-order verification, stock reservation, custom production, dispatch, delivery, invoices, and payments.
- Phase 5: role-scoped dashboard, in-app notifications, Expo push registration, exportable reports, write rate limiting, and clearer session and network errors.

## What's not built

- A native store build, production hosting, and a managed database are outside this repository setup.
- Email or SMS delivery is not included. Notifications are in-app records plus Expo push.
- Accounting export to an external ledger is not included.

## Known limitations

- Push notifications need a physical device or a development build that can obtain an Expo push token. Expo web skips push registration. In-app notifications still work.
- Follow-up reminders are generated when the user opens the notification list, rather than by a background scheduler.
- Dashboard charts are simple bars so they stay light on low-end Android devices.
- Report exports are capped at the most recent matching rows: 1000 orders, 2000 fulfillment lines, and 1000 outstanding invoices.
- Local file URLs use `PUBLIC_BASE_URL`. A phone must be able to reach that host to open a stored PDF.
- `prisma migrate dev` is interactive in this environment. Apply migrations with `prisma migrate deploy`.
- Seed passwords are development credentials and must be changed before a shared deployment.
- JWT development fallbacks are used only when the secrets are unset. Set strong secrets before release.
- The portable PostgreSQL instance under `.local/pgsql` is a local development convenience.
