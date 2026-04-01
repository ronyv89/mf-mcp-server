import { z } from 'zod';

export const screeningRuleSchema = z.object({
  field: z.string(),
  operator: z.enum(['gt', 'gte', 'lt', 'lte', 'eq', 'neq', 'in', 'nin']),
  value: z.union([z.number(), z.string(), z.array(z.union([z.number(), z.string()]))])
});

export const screeningRequestSchema = z.object({
  universe: z.enum(['all', 'equity', 'debt', 'hybrid', 'etf']).default('all'),
  category: z.string().optional(),
  amc: z.string().optional(),
  minHistoryDays: z.number().default(365),
  rules: z.array(screeningRuleSchema),
  sort: z.object({
    field: z.string(),
    order: z.enum(['asc', 'desc']).default('desc')
  }).optional(),
  page: z.number().default(1),
  limit: z.number().default(20)
});

export const screenedFundSchema = z.object({
  schemeCode: z.string(),
  schemeName: z.string(),
  amc: z.string().optional(),
  category: z.string().optional(),
  matchedRules: z.array(z.string()),
  metrics: z.record(z.string(), z.unknown()),
  score: z.number().optional()
});

export const screeningResultSchema = z.object({
  request: screeningRequestSchema,
  results: z.array(screenedFundSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalMatched: z.number(),
    hasNext: z.boolean(),
    hasPrev: z.boolean()
  }),
  summary: z.object({
    totalFundsScreened: z.number(),
    matchedFunds: z.number(),
    executionTime: z.number(),
    warnings: z.array(z.string()).optional()
  })
});

export type ScreeningRule = z.infer<typeof screeningRuleSchema>;
export type ScreeningRequest = z.infer<typeof screeningRequestSchema>;
export type ScreenedFund = z.infer<typeof screenedFundSchema>;
export type ScreeningResult = z.infer<typeof screeningResultSchema>;