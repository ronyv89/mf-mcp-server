import { z } from 'zod';
import { indicatorService } from '../services/indicatorService.js';
import { formatMcpError } from '../utils/errors.js';

export const computeIndicatorsSchema = z.object({
  schemeCode: z.string().min(1).describe('Unique scheme code for the mutual fund'),
  indicators: z.array(
    z.enum(['sma', 'ema', 'rsi', 'macd', 'bollinger', 'roc', 'volatility', 'drawdown', 'returns'])
  ).optional().describe('Specific indicators to compute (default: all)'),
  windows: z.object({
    sma: z.object({
      periods: z.array(z.number().int().min(1)).optional()
    }).optional(),
    ema: z.object({
      periods: z.array(z.number().int().min(1)).optional()
    }).optional(),
    rsi: z.object({
      period: z.number().int().min(1).optional()
    }).optional(),
    macd: z.object({
      fastPeriod: z.number().int().min(1).optional(),
      slowPeriod: z.number().int().min(1).optional(),
      signalPeriod: z.number().int().min(1).optional()
    }).optional(),
    bollinger: z.object({
      period: z.number().int().min(1).optional(),
      stdDev: z.number().min(0.1).optional()
    }).optional(),
    roc: z.object({
      period: z.number().int().min(1).optional()
    }).optional(),
    rolling: z.object({
      periods: z.array(z.number().int().min(1)).optional()
    }).optional()
  }).optional().describe('Custom parameters for indicator calculations')
});

export async function computeIndicators(args: z.infer<typeof computeIndicatorsSchema>) {
  try {
    const snapshot = await indicatorService.computeIndicators(
      args.schemeCode,
      args.indicators,
      args.windows as any
    );

    const indicatorCount = Object.keys(snapshot.indicators).length;
    const signalSummary = `${snapshot.signals.overall.toUpperCase()} (${snapshot.signals.trend}, ${snapshot.signals.momentum} momentum)`;
    
    const summary = `Computed ${indicatorCount} technical indicators for scheme ${args.schemeCode}. Overall signal: ${signalSummary}`;
    
    // Create a simplified signal summary
    const signals = {
      overall: snapshot.signals.overall,
      trend: snapshot.signals.trend,
      momentum: snapshot.signals.momentum,
      strength: calculateSignalStrength(snapshot.indicators)
    };

    return {
      ok: true,
      input: args,
      summary,
      data: {
        snapshot,
        signals,
        asOfDate: snapshot.asOfDate,
        dataQuality: snapshot.dataQuality,
        availableIndicators: Object.keys(snapshot.indicators)
      },
      warnings: snapshot.warnings,
      source: {
        provider: 'computed',
        endpoint: 'indicators',
        retrievedAt: new Date().toISOString()
      }
    };

  } catch (error) {
    const errorInfo = formatMcpError(error as Error);
    
    return {
      ok: false,
      input: args,
      summary: `Failed to compute indicators for scheme ${args.schemeCode}: ${errorInfo.message}`,
      error: errorInfo,
      source: {
        provider: 'computed',
        endpoint: 'indicators',
        retrievedAt: new Date().toISOString()
      }
    };
  }
}

function calculateSignalStrength(indicators: Record<string, any>): 'strong' | 'moderate' | 'weak' {
  const strongSignals = Object.values(indicators).filter((indicator: any) => 
    indicator?.strength === 'strong' || 
    (typeof indicator === 'object' && Object.values(indicator).some((subInd: any) => subInd?.strength === 'strong'))
  ).length;

  const moderateSignals = Object.values(indicators).filter((indicator: any) => 
    indicator?.strength === 'moderate' || 
    (typeof indicator === 'object' && Object.values(indicator).some((subInd: any) => subInd?.strength === 'moderate'))
  ).length;

  if (strongSignals >= 2) return 'strong';
  if (strongSignals >= 1 || moderateSignals >= 2) return 'moderate';
  return 'weak';
}

export const computeIndicatorsTool = {
  name: 'compute_indicators',
  description: 'Calculate technical indicators (SMA, EMA, RSI, MACD, etc.) for a mutual fund scheme with configurable parameters',
  inputSchema: computeIndicatorsSchema,
  handler: computeIndicators
};