import { z } from "zod";

const list = z.array(z.string().trim().min(1).max(80)).max(20).catch([]);

export const criteriaSchema = z.object({
  geography: list,
  sector: list,
  subsectors: list,
  stage: list,
  founded_after: z.number().int().min(1990).max(2100).nullable().catch(null),
  business_model: list,
  preferred_founder_background: list,
  excluded_categories: list,
});

export const thesisTextSchema = z.string().trim().min(10, "Describe your thesis in at least 10 characters.").max(1000, "Keep the thesis under 1,000 characters.");
