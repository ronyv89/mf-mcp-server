import { z } from 'zod';
import { screeningService } from '../services/screeningService.js';
import { formatMcpError } from '../utils/errors.js';

export const screenMutualFundsSchema = z.object({
  universe: z.enum(['all', 'equity', 'debt', 'hybrid', 'etf']).default('all').describe('Investment universe to screen'),
  category: z.string().optional().describe('Filter by specific fund category'),
  amc: z.string().optional().describe('Filter by Asset Management Company'),
  minHistoryDays: z.number().int().min(0).default(365).describe('Minimum days of historical data required'),
  rules: z.array(z.object({
    field: z.string().describe('Field to filter on (e.g., rsi, return_1y, volatility)'),
    operator: z.enum(['gt', 'gte', 'lt', 'lte', 'eq', 'neq', 'in', 'nin']).describe('Comparison operator'),
    value: z.union([
      z.number(),
      z.string(),
      z.array(z.union([z.number(), z.string()]))
    ]).describe('Value(s) to compare against')
  })).min(1).describe('Screening rules to apply'),
  sort: z.object({
    field: z.string().describe('Field to sort results by'),
    order: z.enum(['asc', 'desc']).default('desc').describe('Sort order')
  }).optional().describe('Sort configuration'),
  page: z.number().int().min(1).default(1).describe('Page number for results'),
  limit: z.number().int().min(1).max(100).default(20).describe('Number of results per page')
});

export async function screenMutualFunds(args: z.infer<typeof screenMutualFundsSchema>) {
  try {
    const result = await screeningService.screenFunds(args);

    const ruleDescriptions = args.rules.map(rule => 
      `${rule.field} ${rule.operator} ${Array.isArray(rule.value) ? `[${rule.value.join(', ')}]` : rule.value}`
    );

    const summary = `Screened ${result.summary.totalFundsScreened} funds, found ${result.summary.matchedFunds} matches using ${args.rules.length} rules: ${ruleDescriptions.join(', ')}`;
    
    // Generate screening insights
    const insights = generateScreeningInsights(result);

    return {
      ok: true,
      input: args,
      summary,
      data: {
        result,
        insights,
        appliedRules: ruleDescriptions,
        executionTime: `${result.summary.executionTime}ms`
      },
      warnings: result.summary.warnings,
      source: {
        provider: 'screening',
        endpoint: 'screen',
        retrievedAt: new Date().toISOString()
      }
    };

  } catch (error) {
    const errorInfo = formatMcpError(error as Error);
    
    return {
      ok: false,
      input: args,
      summary: `Screening failed: ${errorInfo.message}`,
      error: errorInfo,
      source: {
        provider: 'screening',
        endpoint: 'screen',
        retrievedAt: new Date().toISOString()
      }
    };
  }
}

function generateScreeningInsights(result: any): any {
  const insights: any = {};

  // Performance distribution
  if (result.results.length > 0) {
    const categories = result.results.reduce((acc: any, fund: any) => {
      const category = fund.category || 'Unknown';
      acc[category] = (acc[category] || 0) + 1;
      return acc;
    }, {});

    const amcs = result.results.reduce((acc: any, fund: any) => {
      const amc = fund.amc || 'Unknown';
      acc[amc] = (acc[amc] || 0) + 1;
      return acc;
    }, {});

    insights.distribution = {
      by_category: categories,
      by_amc: amcs
    };

    // Score distribution
    const scores = result.results.map((f: any) => f.score).filter((s: number) => s != null);
    if (scores.length > 0) {
      insights.score_stats = {
        average: scores.reduce((sum: number, score: number) => sum + score, 0) / scores.length,
        min: Math.min(...scores),
        max: Math.max(...scores)
      };
    }

    // Top performers
    const topPerformers = result.results
      .filter((f: any) => f.score >= 100)
      .slice(0, 5);

    if (topPerformers.length > 0) {
      insights.top_performers = topPerformers.map((f: any) => ({
        schemeCode: f.schemeCode,
        schemeName: f.schemeName,
        matchedRules: f.matchedRules,
        score: f.score
      }));
    }
  }

  // Screening efficiency
  insights.screening_efficiency = {
    match_rate: result.pagination.totalMatched / result.pagination.total * 100,
    selectivity: result.pagination.totalMatched <= result.pagination.total * 0.1 ? 'highly_selective' :
                 result.pagination.totalMatched <= result.pagination.total * 0.3 ? 'moderately_selective' : 'broad',
    execution_time: result.summary.executionTime
  };

  return insights;
}

export const screenMutualFundsTool = {
  name: 'screen_mutual_funds',
  description: 'Screen mutual funds based on custom criteria including technical indicators, returns, volatility, and fundamental metrics',
  inputSchema: screenMutualFundsSchema,
  handler: screenMutualFunds
};