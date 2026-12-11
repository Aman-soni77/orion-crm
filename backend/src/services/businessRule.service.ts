import { prisma } from "../lib/prisma";
import { AppError } from "../utils/AppError";

export const DISCOUNT_APPROVAL_RULE_KEY = "quotation.discount_approval_threshold_percent";

/**
 * Returns the active discount percentage above which a quotation needs manager approval.
 * The threshold lives in BusinessRule so operations can change it without a deploy.
 */
export async function getDiscountApprovalThreshold(): Promise<number> {
  const rule = await prisma.businessRule.findUnique({ where: { key: DISCOUNT_APPROVAL_RULE_KEY } });
  if (!rule || !rule.isActive || rule.numericValue == null) {
    throw new AppError(500, "Discount approval rule is not configured");
  }
  return Number(rule.numericValue);
}

/** A discount strictly greater than the configured threshold requires approval. */
export async function quotationRequiresApproval(discountPercent: number): Promise<boolean> {
  const threshold = await getDiscountApprovalThreshold();
  return discountPercent > threshold;
}

export async function listBusinessRules() {
  return prisma.businessRule.findMany({ orderBy: { key: "asc" } });
}

export async function updateBusinessRule(
  key: string,
  input: { numericValue?: number; isActive?: boolean; description?: string },
  updatedById: string,
) {
  const existing = await prisma.businessRule.findUnique({ where: { key } });
  if (!existing) throw new AppError(404, "Business rule not found");
  return prisma.businessRule.update({
    where: { key },
    data: {
      numericValue: input.numericValue,
      isActive: input.isActive,
      description: input.description,
      updatedById,
    },
  });
}
