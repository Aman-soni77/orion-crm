-- AlterEnum
ALTER TYPE "DispatchStatus" ADD VALUE 'IN_TRANSIT';

-- CreateEnum
CREATE TYPE "ProductionJobStatus" AS ENUM ('QUEUED', 'IN_PROGRESS', 'COMPLETED');

-- AlterTable
ALTER TABLE "orders"
ADD COLUMN "createdById" TEXT,
ADD COLUMN "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
ADD COLUMN "poStorageKey" TEXT,
ADD COLUMN "poFileName" TEXT,
ADD COLUMN "acceptedAt" TIMESTAMP(3),
ADD COLUMN "quotationNumber" TEXT,
ADD COLUMN "customerName" TEXT,
ADD COLUMN "customerLegalName" TEXT,
ADD COLUMN "customerEmail" TEXT,
ADD COLUMN "customerPhone" TEXT,
ADD COLUMN "customerAddress" TEXT,
ADD COLUMN "customerTaxId" TEXT,
ADD COLUMN "customerCity" TEXT,
ADD COLUMN "customerState" TEXT,
ADD COLUMN "customerCountry" TEXT,
ADD COLUMN "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0;

ALTER TABLE "orders" ALTER COLUMN "fulfillmentType" SET DEFAULT 'STOCK';

-- AlterTable
ALTER TABLE "order_line_items"
ADD COLUMN "productName" TEXT,
ADD COLUMN "productSku" TEXT,
ADD COLUMN "unit" TEXT,
ADD COLUMN "discountPercent" DECIMAL(6,2) NOT NULL DEFAULT 0,
ADD COLUMN "fulfillmentType" "FulfillmentType",
ADD COLUMN "reservedQuantity" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN "stockNote" TEXT;

-- AlterTable
ALTER TABLE "invoices"
ADD COLUMN "orderNumber" TEXT,
ADD COLUMN "customerName" TEXT,
ADD COLUMN "snapshot" JSONB,
ADD COLUMN "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "pdfUrl" TEXT,
ADD COLUMN "pdfStorageKey" TEXT,
ADD COLUMN "pdfGeneratedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "inventory_items" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "availableQty" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "reservedQty" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_jobs" (
    "id" TEXT NOT NULL,
    "jobNumber" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderLineItemId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DECIMAL(12,2) NOT NULL,
    "status" "ProductionJobStatus" NOT NULL DEFAULT 'QUEUED',
    "notes" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "production_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dispatch_records" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "dispatchedAt" TIMESTAMP(3) NOT NULL,
    "carrier" TEXT NOT NULL,
    "transportDetails" TEXT,
    "trackingReference" TEXT,
    "dispatchedById" TEXT NOT NULL,
    "deliveryStatus" "DispatchStatus" NOT NULL DEFAULT 'DISPATCHED',
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dispatch_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_line_items" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "productId" TEXT,
    "description" TEXT NOT NULL,
    "productName" TEXT,
    "productSku" TEXT,
    "unit" TEXT,
    "quantity" DECIMAL(12,2) NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "discountPercent" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "invoice_line_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "inventory_items_productId_key" ON "inventory_items"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "production_jobs_jobNumber_key" ON "production_jobs"("jobNumber");

-- CreateIndex
CREATE UNIQUE INDEX "production_jobs_orderLineItemId_key" ON "production_jobs"("orderLineItemId");

-- CreateIndex
CREATE INDEX "production_jobs_orderId_idx" ON "production_jobs"("orderId");

-- CreateIndex
CREATE INDEX "production_jobs_status_idx" ON "production_jobs"("status");

-- CreateIndex
CREATE INDEX "dispatch_records_orderId_idx" ON "dispatch_records"("orderId");

-- CreateIndex
CREATE INDEX "invoice_line_items_invoiceId_idx" ON "invoice_line_items"("invoiceId");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_jobs" ADD CONSTRAINT "production_jobs_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_jobs" ADD CONSTRAINT "production_jobs_orderLineItemId_fkey" FOREIGN KEY ("orderLineItemId") REFERENCES "order_line_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_jobs" ADD CONSTRAINT "production_jobs_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispatch_records" ADD CONSTRAINT "dispatch_records_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispatch_records" ADD CONSTRAINT "dispatch_records_dispatchedById_fkey" FOREIGN KEY ("dispatchedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_line_items" ADD CONSTRAINT "invoice_line_items_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
