-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('APP', 'FIELD');

-- AlterEnum
BEGIN;
CREATE TYPE "LeadStatus_new" AS ENUM ('NEW', 'ASSIGNED', 'IN_PROGRESS', 'CONVERTED', 'LOST');
ALTER TABLE "public"."leads" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "leads" ALTER COLUMN "status" TYPE "LeadStatus_new" USING ("status"::text::"LeadStatus_new");
ALTER TYPE "LeadStatus" RENAME TO "LeadStatus_old";
ALTER TYPE "LeadStatus_new" RENAME TO "LeadStatus";
DROP TYPE "public"."LeadStatus_old";
ALTER TABLE "leads" ALTER COLUMN "status" SET DEFAULT 'NEW';
COMMIT;

-- DropForeignKey
ALTER TABLE "leads" DROP CONSTRAINT "leads_enquiryId_fkey";

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "lostReason" TEXT,
ADD COLUMN     "prospectCompany" TEXT,
ADD COLUMN     "prospectEmail" TEXT,
ADD COLUMN     "prospectName" TEXT,
ADD COLUMN     "prospectPhone" TEXT,
ADD COLUMN     "source" "LeadSource" NOT NULL DEFAULT 'APP',
ADD COLUMN     "title" TEXT,
ALTER COLUMN "enquiryId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "visits" ADD COLUMN     "leadId" TEXT,
ADD COLUMN     "nextAction" TEXT,
ADD COLUMN     "outcome" TEXT;

-- CreateTable
CREATE TABLE "follow_ups" (
    "id" TEXT NOT NULL,
    "salespersonId" TEXT NOT NULL,
    "customerId" TEXT,
    "leadId" TEXT,
    "visitId" TEXT,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "follow_ups_salespersonId_dueAt_idx" ON "follow_ups"("salespersonId", "dueAt");

-- CreateIndex
CREATE INDEX "follow_ups_completedAt_idx" ON "follow_ups"("completedAt");

-- CreateIndex
CREATE INDEX "visits_leadId_idx" ON "visits"("leadId");

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "enquiries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_salespersonId_fkey" FOREIGN KEY ("salespersonId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "visits"("id") ON DELETE SET NULL ON UPDATE CASCADE;
