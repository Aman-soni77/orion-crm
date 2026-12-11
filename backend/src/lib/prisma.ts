import { Prisma, PrismaClient } from "@prisma/client";

const base = new PrismaClient();

/**
 * QuotationRevision is append-only. Application code may create rows and must not
 * update or delete them. The database trigger is the second line of enforcement.
 */
export const prisma = base.$extends({
  query: {
    quotationRevision: {
      async update() {
        throw new Error("QuotationRevision is append-only and cannot be updated");
      },
      async updateMany() {
        throw new Error("QuotationRevision is append-only and cannot be updated");
      },
      async delete() {
        throw new Error("QuotationRevision is append-only and cannot be deleted");
      },
      async deleteMany() {
        throw new Error("QuotationRevision is append-only and cannot be deleted");
      },
      async upsert() {
        throw new Error("QuotationRevision is append-only and cannot be upserted");
      },
    },
  },
});

export type PrismaTx = Prisma.TransactionClient;
