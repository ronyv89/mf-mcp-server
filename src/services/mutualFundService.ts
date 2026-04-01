import { mfApiProvider } from '../providers/mfapi.js';
import { sortByDate, getDateRange } from '../utils/dates.js';
import { roundToDecimals, calculateReturn, isValidNumber } from '../utils/numbers.js';
import { DataNotFoundError, ValidationError } from '../utils/errors.js';
import type { Fund, FundSearchResult, PaginatedFunds } from '../types/fund.js';
import type { NavHistory, LatestNav } from '../types/nav.js';

export class MutualFundService {
  async searchFunds(query: string, limit: number = 10, amc?: string, category?: string): Promise<FundSearchResult[]> {
    if (!query.trim()) {
      throw new ValidationError('Search query cannot be empty');
    }

    const schemes = await mfApiProvider.searchSchemes(query, limit * 2); // Get more to filter
    
    let results: FundSearchResult[] = schemes.map(scheme => ({
      schemeCode: String(scheme.schemeCode),
      schemeName: scheme.schemeName,
      amc: undefined, // MFAPI doesn't provide AMC in search
      category: undefined, // MFAPI doesn't provide category in search
      relevanceScore: this.calculateRelevanceScore(query, scheme.schemeName),
      matchReason: this.getMatchReason(query, scheme.schemeName)
    }));

    // Filter by AMC if provided (would need scheme details for this)
    if (amc) {
      // This would require additional API calls to get details for each scheme
      // For now, we'll just note this limitation
    }

    // Filter by category if provided
    if (category) {
      // This would require additional API calls to get details for each scheme
      // For now, we'll just note this limitation
    }

    // Sort by relevance score and limit results
    results = results
      .sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0))
      .slice(0, limit);

    return results;
  }

  async listFunds(page: number = 1, limit: number = 20): Promise<PaginatedFunds> {
    const result = await mfApiProvider.listSchemes(page, limit);
    
    const funds: Fund[] = result.schemes.map(scheme => ({
      schemeCode: String(scheme.schemeCode),
      schemeName: scheme.schemeName
    }));

    return {
      funds,
      pagination: {
        page,
        limit,
        total: result.total,
        hasNext: (page * limit) < result.total,
        hasPrev: page > 1
      }
    };
  }

  async getFundDetails(schemeCode: string): Promise<Fund & { summary?: any }> {
    if (!schemeCode.trim()) {
      throw new ValidationError('Scheme code cannot be empty');
    }

    const details = await mfApiProvider.getSchemeDetails(schemeCode);
    
    if (!details.meta) {
      throw new DataNotFoundError(`Fund details not found for scheme code: ${schemeCode}`);
    }

    // Calculate summary stats from NAV history
    const navHistory = details.data || [];
    const summary = await this.calculateFundSummary(navHistory);

    return {
      schemeCode: String(details.meta.scheme_code),
      schemeName: details.meta.scheme_name,
      category: details.meta.scheme_category,
      amc: undefined, // Extract from scheme name if possible
      summary
    };
  }

  async getLatestNav(schemeCode: string): Promise<LatestNav> {
    if (!schemeCode.trim()) {
      throw new ValidationError('Scheme code cannot be empty');
    }

    const latest = await mfApiProvider.getLatestNav(schemeCode);
    const nav = parseFloat(latest.nav);
    
    if (!isValidNumber(nav)) {
      throw new DataNotFoundError(`Invalid NAV data for scheme: ${schemeCode}`);
    }

    // Try to get previous NAV for change calculation
    let change: number | undefined;
    let changePercent: number | undefined;

    try {
      const history = await mfApiProvider.getNavHistory(schemeCode);
      if (history.length >= 2) {
        const sortedHistory = sortByDate(history);
        const previousNav = parseFloat((sortedHistory[sortedHistory.length - 2] as any).nav);
        if (isValidNumber(previousNav)) {
          change = roundToDecimals(nav - previousNav);
          changePercent = roundToDecimals(calculateReturn(previousNav, nav));
        }
      }
    } catch {
      // Ignore errors when calculating change
    }

    return {
      schemeCode,
      schemeName: latest.scheme_name,
      nav: roundToDecimals(nav),
      date: latest.date,
      change,
      changePercent,
      retrievedAt: new Date().toISOString()
    };
  }

  async getNavHistory(
    schemeCode: string, 
    fromDate?: string, 
    toDate?: string, 
    limit?: number
  ): Promise<NavHistory> {
    if (!schemeCode.trim()) {
      throw new ValidationError('Scheme code cannot be empty');
    }

    const [details, history] = await Promise.all([
      mfApiProvider.getSchemeDetails(schemeCode),
      mfApiProvider.getNavHistory(schemeCode, fromDate, toDate)
    ]);

    let processedHistory = history
      .map(record => ({
        date: record.date,
        nav: parseFloat(record.nav),
        schemeCode
      }))
      .filter(record => isValidNumber(record.nav));

    // Sort by date ascending
    processedHistory = sortByDate(processedHistory) as any;

    // Apply limit if specified
    if (limit && limit > 0) {
      processedHistory = processedHistory.slice(-limit); // Get the most recent records
    }

    const dateRange = getDateRange(processedHistory);

    return {
      schemeCode,
      schemeName: details.meta.scheme_name,
      data: processedHistory,
      meta: {
        totalRecords: processedHistory.length,
        fromDate: dateRange?.earliest,
        toDate: dateRange?.latest,
        dataSource: 'mfapi',
        retrievedAt: new Date().toISOString()
      }
    };
  }

  private calculateRelevanceScore(query: string, schemeName: string): number {
    const queryLower = query.toLowerCase();
    const nameLower = schemeName.toLowerCase();
    
    // Exact match
    if (nameLower === queryLower) return 100;
    
    // Starts with query
    if (nameLower.startsWith(queryLower)) return 90;
    
    // Contains query
    if (nameLower.includes(queryLower)) return 70;
    
    // Word match
    const queryWords = queryLower.split(/\s+/);
    const nameWords = nameLower.split(/\s+/);
    const matchedWords = queryWords.filter(word => 
      nameWords.some(nameWord => nameWord.includes(word))
    );
    
    return Math.max(0, (matchedWords.length / queryWords.length) * 50);
  }

  private getMatchReason(query: string, schemeName: string): string {
    const queryLower = query.toLowerCase();
    const nameLower = schemeName.toLowerCase();
    
    if (nameLower === queryLower) return 'Exact match';
    if (nameLower.startsWith(queryLower)) return 'Name starts with query';
    if (nameLower.includes(queryLower)) return 'Name contains query';
    
    const queryWords = queryLower.split(/\s+/);
    const nameWords = nameLower.split(/\s+/);
    const matchedWords = queryWords.filter(word => 
      nameWords.some(nameWord => nameWord.includes(word))
    );
    
    return `Matches ${matchedWords.length}/${queryWords.length} words`;
  }

  private async calculateFundSummary(navHistory: any[]): Promise<any> {
    if (!navHistory || navHistory.length === 0) {
      return null;
    }

    const validRecords = navHistory
      .map(record => ({
        date: record.date,
        nav: parseFloat(record.nav)
      }))
      .filter(record => isValidNumber(record.nav));

    if (validRecords.length < 2) {
      return { error: 'Insufficient data for summary' };
    }

    const sortedRecords = sortByDate(validRecords);
    const latestNav = (sortedRecords[sortedRecords.length - 1] as any).nav;
    const oldestNav = (sortedRecords[0] as any).nav;

    return {
      totalRecords: sortedRecords.length,
      oldestDate: sortedRecords[0].date,
      latestDate: sortedRecords[sortedRecords.length - 1].date,
      oldestNav: roundToDecimals(oldestNav),
      latestNav: roundToDecimals(latestNav),
      totalReturn: roundToDecimals(calculateReturn(oldestNav, latestNav)),
      dataQuality: {
        completeness: (validRecords.length / navHistory.length) * 100
      }
    };
  }
}

export const mutualFundService = new MutualFundService();