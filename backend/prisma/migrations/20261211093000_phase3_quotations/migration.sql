-- AlterEnum
ALTER TYPE "QuotationStatus" ADD VALUE 'PENDING_APPROVAL';
ALTER TYPE "QuotationStatus" ADD VALUE 'EXPIRED';

-- CreateEnum
CREATE TYPE "ApprovalDecision" AS ENUM ('APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CounterOfferStatus" AS ENUM ('APPLIED', 'DECLINED');

-- AlterTable
ALTER TABLE "quotations" ADD COLUMN "paymentTerms" TEXT,
ADD COLUMN "deliveryTerms" TEXT,
ADD COLUMN "maxDiscountPercent" DECIMAL(6,2) NOT NULL DEFAULT 0,
ADD COLUMN "approvalComment" TEXT,
ADD COLUMN "approvedDiscountPercent" DECIMAL(6,2),
ADD COLUMN "submittedForApprovalAt" TIMESTAMP(3),
ADD COLUMN "sentAt" TIMESTAMP(3),
ADD COLUMN "pdfUrl" TEXT,
ADD COLUMN "pdfStorageKey" TEXT,
ADD COLUMN "pdfGeneratedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "quotation_approvals" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "decision" "ApprovalDecision" NOT NULL,
    "discountPercent" DECIMAL(6,2) NOT NULL,
    "maxLineDiscountPercent" DECIMAL(6,2) NOT NULL,
    "thresholdPercent" DECIMAL(6,2) NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quotation_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_counter_offers" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "submittedById" TEXT NOT NULL,
    "onBehalfOfCustomer" BOOLEAN NOT NULL DEFAULT false,
    "overallProposedTotal" DECIMAL(14,2),
    "overallDiscountPercent" DECIMAL(6,2),
    "note" TEXT,
    "status" "CounterOfferStatus" NOT NULL DEFAULT 'APPLIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quotation_counter_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_counter_offer_lines" (
    "id" TEXT NOT NULL,
    "counterOfferId" TEXT NOT NULL,
    "lineItemId" TEXT NOT NULL,
    "proposedUnitPrice" DECIMAL(12,2),
    "proposedDiscountPercent" DECIMAL(6,2),

    CONSTRAINT "quotation_counter_offer_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quotation_approvals_quotationId_createdAt_idx" ON "quotation_approvals"("quotationId", "createdAt");

-- CreateIndex
CREATE INDEX "quotation_counter_offers_quotationId_createdAt_idx" ON "quotation_counter_offers"("quotationId", "createdAt");

-- CreateIndex
CREATE INDEX "quotation_counter_offer_lines_counterOfferId_idx" ON "quotation_counter_offer_lines"("counterOfferId");

-- AddForeignKey
ALTER TABLE "quotation_approvals" ADD CONSTRAINT "quotation_approvals_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_approvals" ADD CONSTRAINT "quotation_approvals_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_counter_offers" ADD CONSTRAINT "quotation_counter_offers_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_counter_offers" ADD CONSTRAINT "quotation_counter_offers_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_counter_offer_lines" ADD CONSTRAINT "quotation_counter_offer_lines_counterOfferId_fkey" FOREIGN KEY ("counterOfferId") REFERENCES "quotation_counter_offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
