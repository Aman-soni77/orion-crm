import { Request, Response } from "express";
import { z } from "zod";
import * as businessRuleService from "../services/businessRule.service";
import { AppError } from "../utils/AppError";

const updateSchema = z.object({
  numericValue: z.number().optional(),
  isActive: z.boolean().optional(),
  description: z.string().optional(),
});

export async function list(_req: Request, res: Response) {
  const rules = await businessRuleService.listBusinessRules();
  res.json(
    rules.map((rule) => ({
      id: rule.id,
      key: rule.key,
      description: rule.description,
      numericValue: rule.numericValue == null ? null : Number(rule.numericValue),
      config: rule.config,
      isActive: rule.isActive,
      updatedAt: rule.updatedAt,
    })),
  );
}

export async function update(req: Request, res: Response) {
  if (!req.user) throw new AppError(401, "Authentication required");
  const body = updateSchema.parse(req.body);
  const key = Array.isArray(req.params.key) ? req.params.key[0] : req.params.key;
  const rule = await businessRuleService.updateBusinessRule(key, body, req.user.id);
  res.json({
    id: rule.id,
    key: rule.key,
    description: rule.description,
    numericValue: rule.numericValue == null ? null : Number(rule.numericValue),
    isActive: rule.isActive,
  });
}
