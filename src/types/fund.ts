import { z } from 'zod';

export const fundSchema = z.object({
  schemeCode: z.string(),
  schemeName: z.string(),
  amc: z.string().optional(),
  category: z.string().optional(),
  subcategory: z.string().optional(),
  isin: z.string().optional(),
  launchDate: z.string().optional(),
  closeDate: z.string().optional(),
  status: z.enum(['active', 'closed', 'suspended']).optional()
});

export const fundSearchResultSchema = z.object({
  schemeCode: z.string(),
  schemeName: z.string(),
  amc: z.string().optional(),
  category: z.string().optional(),
  relevanceScore: z.number().optional(),
  matchReason: z.string().optional()
});

export const paginatedFundsSchema = z.object({
  funds: z.array(fundSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    hasNext: z.boolean(),
    hasPrev: z.boolean()
  })
});

export type Fund = z.infer<typeof fundSchema>;
export type FundSearchResult = z.infer<typeof fundSearchResultSchema>;
export type PaginatedFunds = z.infer<typeof paginatedFundsSchema>;