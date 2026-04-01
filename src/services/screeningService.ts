import { mutualFundService } from './mutualFundService.js';
import { indicatorService } from './indicatorService.js';
import { ValidationError, DataNotFoundError } from '../utils/errors.js';
import type { ScreeningRequest, ScreeningResult, ScreenedFund, ScreeningRule } from '../types/screening.js';
import type { Fund } from '../types/fund.js';

export class ScreeningService {
  async screenFunds(request: ScreeningRequest): Promise<ScreeningResult> {
    const startTime = Date.now();
    
    // Validate request
    if (!request.rules || request.rules.length === 0) {
      throw new ValidationError('At least one screening rule is required');
    }

    // Get universe of funds to screen
    const funds = await this.getScreeningUniverse(request);
    
    if (funds.length === 0) {
      throw new DataNotFoundError('No funds found in the specified universe');
    }

    const screenedFunds: ScreenedFund[] = [];
    const warnings: string[] = [];
    let processedCount = 0;

    // Screen each fund
    for (const fund of funds) {
      processedCount++;
      
      try {
        // Get fund data needed for screening
        const fundData = await this.getFundDataForScreening(fund, request);
        
        // Check if fund meets minimum history requirement
        if (request.minHistoryDays > 0 && fundData.historyDays < request.minHistoryDays) {
          continue;
        }

        // Apply screening rules
        const { matches, matchedRules, score } = this.applyScreeningRules(fundData, request.rules);
        
        if (matches) {
          screenedFunds.push({
            schemeCode: fund.schemeCode,
            schemeName: fund.schemeName,
            amc: fund.amc,
            category: fund.category,
            matchedRules,
            metrics: fundData.metrics,
            score
          });
        }

        // Limit processing for large datasets
        if (processedCount >= 1000) {
          warnings.push('Processing limited to first 1000 funds for performance');
          break;
        }

      } catch (error) {
        // Log error but continue processing other funds
        if (error instanceof Error) {
          warnings.push(`Error processing fund ${fund.schemeCode}: ${error.message}`);
        }
      }
    }

    // Sort results
    if (request.sort) {
      screenedFunds.sort((a, b) => this.compareFunds(a, b, request.sort!));
    }

    // Apply pagination
    const totalMatched = screenedFunds.length;
    const startIndex = (request.page - 1) * request.limit;
    const endIndex = startIndex + request.limit;
    const paginatedResults = screenedFunds.slice(startIndex, endIndex);

    const executionTime = Date.now() - startTime;

    return {
      request,
      results: paginatedResults,
      pagination: {
        page: request.page,
        limit: request.limit,
        total: funds.length,
        totalMatched,
        hasNext: endIndex < totalMatched,
        hasPrev: request.page > 1
      },
      summary: {
        totalFundsScreened: processedCount,
        matchedFunds: totalMatched,
        executionTime,
        warnings: warnings.length > 0 ? warnings : undefined
      }
    };
  }

  private async getScreeningUniverse(request: ScreeningRequest): Promise<Fund[]> {
    // For now, get a subset of funds from the API
    // In a production system, this would be optimized with a proper database
    const result = await mutualFundService.listFunds(1, 200); // Get first 200 funds
    
    let funds = result.funds;

    // Filter by category if specified
    if (request.category) {
      funds = funds.filter(fund => 
        fund.category?.toLowerCase().includes(request.category!.toLowerCase())
      );
    }

    // Filter by AMC if specified
    if (request.amc) {
      funds = funds.filter(fund => 
        fund.amc?.toLowerCase().includes(request.amc!.toLowerCase()) ||
        fund.schemeName.toLowerCase().includes(request.amc!.toLowerCase())
      );
    }

    return funds;
  }

  private async getFundDataForScreening(fund: Fund, _request: ScreeningRequest): Promise<{
    fund: Fund;
    historyDays: number;
    metrics: Record<string, unknown>;
  }> {
    // Get basic fund data
    const [latestNav, navHistory] = await Promise.all([
      mutualFundService.getLatestNav(fund.schemeCode).catch(() => null),
      mutualFundService.getNavHistory(fund.schemeCode).catch(() => null)
    ]);

    const historyDays = navHistory ? navHistory.data.length : 0;
    const metrics: Record<string, unknown> = {};

    // Add basic metrics
    if (latestNav) {
      metrics.latest_nav = latestNav.nav;
      metrics.latest_date = latestNav.date;
      metrics.change = latestNav.change;
      metrics.change_percent = latestNav.changePercent;
    }

    // Add historical metrics if we have sufficient data
    if (navHistory && navHistory.data.length >= 30) {
      try {
        const indicators = await indicatorService.computeIndicators(fund.schemeCode, ['rsi', 'volatility', 'returns']);
        
        // Extract relevant metrics for screening
        if (indicators.indicators.rsi) {
          const rsi = indicators.indicators.rsi as any;
          metrics.rsi = rsi.value;
          metrics.rsi_level = rsi.level;
        }

        if (indicators.indicators.volatility) {
          const volatility = indicators.indicators.volatility as any;
          metrics.volatility = volatility.coefficientOfVariation;
          metrics.volatility_signal = volatility.signal;
        }

        if (indicators.indicators.returns) {
          const returns = indicators.indicators.returns as any;
          if (returns['90d']) {
            metrics.return_90d = returns['90d'].annualized_return;
          }
          if (returns['365d']) {
            metrics.return_1y = returns['365d'].annualized_return;
          }
        }

        metrics.overall_signal = indicators.signals.overall;
        metrics.trend = indicators.signals.trend;

      } catch (error) {
        // If indicator calculation fails, continue without those metrics
        metrics.indicators_error = error instanceof Error ? error.message : 'Unknown error';
      }
    }

    metrics.history_days = historyDays;
    metrics.category = fund.category;
    metrics.amc = fund.amc;

    return {
      fund,
      historyDays,
      metrics
    };
  }

  private applyScreeningRules(
    fundData: { metrics: Record<string, unknown> }, 
    rules: ScreeningRule[]
  ): { matches: boolean; matchedRules: string[]; score: number } {
    const matchedRules: string[] = [];
    let totalScore = 0;

    for (const rule of rules) {
      const value = fundData.metrics[rule.field];
      const matches = this.evaluateRule(value, rule);
      
      if (matches) {
        matchedRules.push(this.formatRuleDescription(rule));
        totalScore += 1;
      }
    }

    const allRulesMatch = matchedRules.length === rules.length;
    const score = rules.length > 0 ? (totalScore / rules.length) * 100 : 0;

    return {
      matches: allRulesMatch,
      matchedRules,
      score
    };
  }

  private evaluateRule(value: unknown, rule: ScreeningRule): boolean {
    if (value === null || value === undefined) {
      return false;
    }

    const { operator, value: ruleValue } = rule;

    switch (operator) {
      case 'gt':
        return typeof value === 'number' && typeof ruleValue === 'number' && value > ruleValue;
      
      case 'gte':
        return typeof value === 'number' && typeof ruleValue === 'number' && value >= ruleValue;
      
      case 'lt':
        return typeof value === 'number' && typeof ruleValue === 'number' && value < ruleValue;
      
      case 'lte':
        return typeof value === 'number' && typeof ruleValue === 'number' && value <= ruleValue;
      
      case 'eq':
        return value === ruleValue;
      
      case 'neq':
        return value !== ruleValue;
      
      case 'in':
        return Array.isArray(ruleValue) && ruleValue.includes(value as any);
      
      case 'nin':
        return Array.isArray(ruleValue) && !ruleValue.includes(value as any);
      
      default:
        return false;
    }
  }

  private formatRuleDescription(rule: ScreeningRule): string {
    const { field, operator, value } = rule;
    
    const operatorMap: Record<string, string> = {
      'gt': '>',
      'gte': '>=',
      'lt': '<',
      'lte': '<=',
      'eq': '=',
      'neq': '!=',
      'in': 'in',
      'nin': 'not in'
    };

    const opSymbol = operatorMap[operator] || operator;
    const valueStr = Array.isArray(value) ? `[${value.join(', ')}]` : String(value);
    
    return `${field} ${opSymbol} ${valueStr}`;
  }

  private compareFunds(a: ScreenedFund, b: ScreenedFund, sort: { field: string; order: 'asc' | 'desc' }): number {
    const aValue = a.metrics[sort.field];
    const bValue = b.metrics[sort.field];

    // Handle null/undefined values
    if (aValue == null && bValue == null) return 0;
    if (aValue == null) return sort.order === 'asc' ? 1 : -1;
    if (bValue == null) return sort.order === 'asc' ? -1 : 1;

    // Compare values
    let result = 0;
    if (typeof aValue === 'number' && typeof bValue === 'number') {
      result = aValue - bValue;
    } else {
      result = String(aValue).localeCompare(String(bValue));
    }

    return sort.order === 'desc' ? -result : result;
  }
}

export const screeningService = new ScreeningService();