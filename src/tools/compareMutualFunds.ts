import { z } from 'zod';
import { mutualFundService } from '../services/mutualFundService.js';
import { indicatorService } from '../services/indicatorService.js';
import { formatMcpError } from '../utils/errors.js';

export const compareMutualFundsSchema = z.object({
  schemeCodes: z.array(z.string().min(1)).min(2).max(10).describe('Array of scheme codes to compare (2-10 funds)'),
  metrics: z.array(
    z.enum(['latest_nav', 'returns', 'volatility', 'rsi', 'drawdown', 'signals'])
  ).optional().describe('Specific metrics to compare (default: all)')
});

export async function compareMutualFunds(args: z.infer<typeof compareMutualFundsSchema>) {
  try {
    const requestedMetrics = args.metrics || ['latest_nav', 'returns', 'volatility', 'rsi', 'drawdown', 'signals'];
    const comparisons: any[] = [];
    const errors: string[] = [];

    for (const schemeCode of args.schemeCodes) {
      try {
        const fundData = await this.getFundComparisonData(schemeCode, requestedMetrics);
        comparisons.push(fundData);
      } catch (error) {
        errors.push(`${schemeCode}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        // Add placeholder data for failed funds
        comparisons.push({
          schemeCode,
          schemeName: 'Error loading data',
          error: error instanceof Error ? error.message : 'Unknown error',
          metrics: {}
        });
      }
    }

    const successfulComparisons = comparisons.filter(c => !c.error);
    const summary = `Compared ${successfulComparisons.length}/${args.schemeCodes.length} mutual funds across ${requestedMetrics.length} metrics`;

    // Generate comparison insights
    const insights = this.generateComparisonInsights(successfulComparisons, requestedMetrics);

    return {
      ok: true,
      input: args,
      summary,
      data: {
        comparisons,
        insights,
        requestedMetrics,
        comparisonDate: new Date().toISOString().split('T')[0]
      },
      warnings: errors.length > 0 ? errors : undefined,
      source: {
        provider: 'comparison',
        endpoint: 'compare',
        retrievedAt: new Date().toISOString()
      }
    };

  } catch (error) {
    const errorInfo = formatMcpError(error as Error);
    
    return {
      ok: false,
      input: args,
      summary: `Comparison failed: ${errorInfo.message}`,
      error: errorInfo,
      source: {
        provider: 'comparison',
        endpoint: 'compare',
        retrievedAt: new Date().toISOString()
      }
    };
  }
}

async function getFundComparisonData(schemeCode: string, metrics: string[]): Promise<any> {
  const promises: Promise<any>[] = [];

  // Get basic fund details and latest NAV
  promises.push(mutualFundService.getFundDetails(schemeCode));
  promises.push(mutualFundService.getLatestNav(schemeCode));

  // Get indicators if needed
  const needsIndicators = metrics.some(m => ['returns', 'volatility', 'rsi', 'drawdown', 'signals'].includes(m));
  if (needsIndicators) {
    promises.push(
      indicatorService.computeIndicators(schemeCode, ['rsi', 'volatility', 'drawdown', 'returns'])
        .catch(error => ({ error: error.message }))
    );
  } else {
    promises.push(Promise.resolve(null));
  }

  const [fundDetails, latestNav, indicators] = await Promise.all(promises);

  const comparisonData: any = {
    schemeCode,
    schemeName: fundDetails.schemeName,
    category: fundDetails.category,
    amc: fundDetails.amc,
    metrics: {}
  };

  // Add requested metrics
  if (metrics.includes('latest_nav')) {
    comparisonData.metrics.latest_nav = {
      value: latestNav.nav,
      date: latestNav.date,
      change: latestNav.change,
      changePercent: latestNav.changePercent
    };
  }

  if (indicators && !indicators.error) {
    if (metrics.includes('returns') && indicators.indicators.returns) {
      comparisonData.metrics.returns = {
        '90d': indicators.indicators.returns['90d']?.annualized_return,
        '365d': indicators.indicators.returns['365d']?.annualized_return
      };
    }

    if (metrics.includes('volatility') && indicators.indicators.volatility) {
      comparisonData.metrics.volatility = {
        coefficient: indicators.indicators.volatility.coefficientOfVariation,
        signal: indicators.indicators.volatility.signal
      };
    }

    if (metrics.includes('rsi') && indicators.indicators.rsi) {
      comparisonData.metrics.rsi = {
        value: indicators.indicators.rsi.value,
        level: indicators.indicators.rsi.level,
        signal: indicators.indicators.rsi.signal
      };
    }

    if (metrics.includes('drawdown') && indicators.indicators.drawdown) {
      comparisonData.metrics.drawdown = {
        current: indicators.indicators.drawdown.current_drawdown,
        max: indicators.indicators.drawdown.max_drawdown,
        severity: indicators.indicators.drawdown.severity
      };
    }

    if (metrics.includes('signals')) {
      comparisonData.metrics.signals = {
        overall: indicators.signals.overall,
        trend: indicators.signals.trend,
        momentum: indicators.signals.momentum
      };
    }
  }

  return comparisonData;
}

function generateComparisonInsights(comparisons: any[], metrics: string[]): any {
  if (comparisons.length < 2) {
    return { message: 'Need at least 2 funds for meaningful comparison' };
  }

  const insights: any = {};

  // Best/worst performers for each metric
  if (metrics.includes('latest_nav') && comparisons.every(c => c.metrics.latest_nav?.changePercent != null)) {
    const navChanges = comparisons.map(c => ({
      schemeCode: c.schemeCode,
      schemeName: c.schemeName,
      change: c.metrics.latest_nav.changePercent
    }));
    
    navChanges.sort((a, b) => b.change - a.change);
    insights.recent_performance = {
      best: navChanges[0],
      worst: navChanges[navChanges.length - 1]
    };
  }

  if (metrics.includes('returns')) {
    const returns1Y = comparisons
      .filter(c => c.metrics.returns?.['365d'] != null)
      .map(c => ({
        schemeCode: c.schemeCode,
        schemeName: c.schemeName,
        return: c.metrics.returns['365d']
      }))
      .sort((a, b) => b.return - a.return);

    if (returns1Y.length > 0) {
      insights.annual_returns = {
        best: returns1Y[0],
        worst: returns1Y[returns1Y.length - 1],
        average: returns1Y.reduce((sum, r) => sum + r.return, 0) / returns1Y.length
      };
    }
  }

  if (metrics.includes('volatility')) {
    const volatilities = comparisons
      .filter(c => c.metrics.volatility?.coefficient != null)
      .map(c => ({
        schemeCode: c.schemeCode,
        schemeName: c.schemeName,
        volatility: c.metrics.volatility.coefficient
      }))
      .sort((a, b) => a.volatility - b.volatility);

    if (volatilities.length > 0) {
      insights.volatility_ranking = {
        least_volatile: volatilities[0],
        most_volatile: volatilities[volatilities.length - 1]
      };
    }
  }

  if (metrics.includes('signals')) {
    const signalCounts = { bullish: 0, bearish: 0, neutral: 0 };
    comparisons.forEach(c => {
      if (c.metrics.signals?.overall) {
        signalCounts[c.metrics.signals.overall as keyof typeof signalCounts]++;
      }
    });

    insights.signal_distribution = signalCounts;
  }

  return insights;
}

export const compareMutualFundsTool = {
  name: 'compare_mutual_funds',
  description: 'Compare multiple mutual fund schemes side-by-side across various performance and technical metrics',
  inputSchema: compareMutualFundsSchema,
  handler: compareMutualFunds
};