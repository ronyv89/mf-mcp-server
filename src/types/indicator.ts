import { z } from 'zod';

export const indicatorConfigSchema = z.object({
  sma: z.object({
    periods: z.array(z.number()).default([20, 50, 200])
  }).optional(),
  ema: z.object({
    periods: z.array(z.number()).default([12, 26, 50])
  }).optional(),
  rsi: z.object({
    period: z.number().default(14)
  }).optional(),
  macd: z.object({
    fastPeriod: z.number().default(12),
    slowPeriod: z.number().default(26),
    signalPeriod: z.number().default(9)
  }).optional(),
  bollinger: z.object({
    period: z.number().default(20),
    stdDev: z.number().default(2)
  }).optional(),
  roc: z.object({
    period: z.number().default(10)
  }).optional(),
  rolling: z.object({
    periods: z.array(z.number()).default([30, 90, 180, 365])
  }).optional()
});

export const indicatorValueSchema = z.object({
  value: z.number(),
  signal: z.enum(['bullish', 'bearish', 'neutral']).optional(),
  strength: z.enum(['strong', 'moderate', 'weak']).optional()
});

export const indicatorSnapshotSchema = z.object({
  schemeCode: z.string(),
  asOfDate: z.string(),
  indicators: z.record(z.string(), z.unknown()),
  signals: z.object({
    overall: z.enum(['bullish', 'bearish', 'neutral']),
    trend: z.enum(['uptrend', 'downtrend', 'sideways']),
    momentum: z.enum(['increasing', 'decreasing', 'stable'])
  }),
  warnings: z.array(z.string()).optional(),
  dataQuality: z.object({
    totalDataPoints: z.number(),
    missingDataPoints: z.number(),
    earliestDate: z.string(),
    latestDate: z.string()
  })
});

export type IndicatorConfig = z.infer<typeof indicatorConfigSchema>;
export type IndicatorValue = z.infer<typeof indicatorValueSchema>;
export type IndicatorSnapshot = z.infer<typeof indicatorSnapshotSchema>;