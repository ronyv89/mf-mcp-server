import { z } from 'zod';

export const navRecordSchema = z.object({
  date: z.string(),
  nav: z.number(),
  schemeCode: z.string().optional()
});

export const navHistorySchema = z.object({
  schemeCode: z.string(),
  schemeName: z.string(),
  data: z.array(navRecordSchema),
  meta: z.object({
    totalRecords: z.number(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
    dataSource: z.string(),
    retrievedAt: z.string()
  })
});

export const latestNavSchema = z.object({
  schemeCode: z.string(),
  schemeName: z.string(),
  nav: z.number(),
  date: z.string(),
  change: z.number().optional(),
  changePercent: z.number().optional(),
  retrievedAt: z.string()
});

export type NavRecord = z.infer<typeof navRecordSchema>;
export type NavHistory = z.infer<typeof navHistorySchema>;
export type LatestNav = z.infer<typeof latestNavSchema>;