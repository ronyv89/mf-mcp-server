import { config } from '../config/env.js';
import { httpGet } from '../utils/http.js';
import { globalCache } from '../utils/cache.js';
import { ProviderError, DataNotFoundError } from '../utils/errors.js';
import type { 
  FundProvider, 
  MfApiScheme, 
  MfApiSchemeDetails, 
  MfApiLatestNav, 
  MfApiNavRecord,
  MfApiSearchResult 
} from './types.js';

export class MfApiProvider implements FundProvider {
  private baseUrl: string;

  constructor() {
    this.baseUrl = config.MFAPI_BASE_URL;
  }

  private getCacheKey(endpoint: string, params?: Record<string, string>): string {
    const paramStr = params ? new URLSearchParams(params).toString() : '';
    return `mfapi:${endpoint}${paramStr ? ':' + paramStr : ''}`;
  }

  async searchSchemes(query: string, limit: number = 10): Promise<MfApiScheme[]> {
    try {
      const cacheKey = this.getCacheKey('search', { q: query, limit: limit.toString() });
      
      return await globalCache.getOrSet(cacheKey, async () => {
        const response = await httpGet<MfApiSearchResult>(`${this.baseUrl}/mf/search?q=${encodeURIComponent(query)}`);
        
        if (!response.schemes || !Array.isArray(response.schemes)) {
          throw new DataNotFoundError(`No schemes found for query: ${query}`);
        }

        return response.schemes.slice(0, limit);
      }, 300) as Promise<MfApiScheme[]>;

    } catch (error) {
      if (error instanceof DataNotFoundError) {
        throw error;
      }
      throw new ProviderError(`Failed to search schemes: ${error instanceof Error ? error.message : 'Unknown error'}`, {
        query,
        limit
      });
    }
  }

  async listSchemes(page: number = 1, limit: number = 20): Promise<{ schemes: MfApiScheme[]; total: number }> {
    try {
      const cacheKey = this.getCacheKey('list', { page: page.toString(), limit: limit.toString() });
      
      return await globalCache.getOrSet(cacheKey, async () => {
        const response = await httpGet<MfApiScheme[]>(`${this.baseUrl}/mf`);
        
        if (!Array.isArray(response)) {
          throw new DataNotFoundError('No schemes data available');
        }

        const startIndex = (page - 1) * limit;
        const endIndex = startIndex + limit;
        const schemes = response.slice(startIndex, endIndex);

        return {
          schemes,
          total: response.length
        };
      }, 600) as Promise<{ schemes: MfApiScheme[]; total: number }>;

    } catch (error) {
      throw new ProviderError(`Failed to list schemes: ${error instanceof Error ? error.message : 'Unknown error'}`, {
        page,
        limit
      });
    }
  }

  async getSchemeDetails(schemeCode: string): Promise<MfApiSchemeDetails> {
    try {
      const cacheKey = this.getCacheKey('details', { schemeCode });
      
      return await globalCache.getOrSet(cacheKey, async () => {
        const response = await httpGet<MfApiSchemeDetails>(`${this.baseUrl}/mf/${schemeCode}`);
        
        if (!response.meta || !response.data) {
          throw new DataNotFoundError(`Scheme details not found for code: ${schemeCode}`);
        }

        return response;
      }, 300) as Promise<MfApiSchemeDetails>;

    } catch (error) {
      if (error instanceof DataNotFoundError) {
        throw error;
      }
      throw new ProviderError(`Failed to get scheme details: ${error instanceof Error ? error.message : 'Unknown error'}`, {
        schemeCode
      });
    }
  }

  async getLatestNav(schemeCode: string): Promise<MfApiLatestNav> {
    try {
      const cacheKey = this.getCacheKey('latest', { schemeCode });
      
      return await globalCache.getOrSet(cacheKey, async () => {
        const response = await httpGet<MfApiLatestNav>(`${this.baseUrl}/mf/${schemeCode}/latest`);
        
        if (!response.nav || !response.date) {
          throw new DataNotFoundError(`Latest NAV not found for scheme: ${schemeCode}`);
        }

        return response;
      }, 60) as Promise<MfApiLatestNav>;

    } catch (error) {
      if (error instanceof DataNotFoundError) {
        throw error;
      }
      throw new ProviderError(`Failed to get latest NAV: ${error instanceof Error ? error.message : 'Unknown error'}`, {
        schemeCode
      });
    }
  }

  async getNavHistory(schemeCode: string, fromDate?: string, toDate?: string): Promise<MfApiNavRecord[]> {
    try {
      const params: Record<string, string> = { schemeCode };
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;
      
      const cacheKey = this.getCacheKey('history', params);
      
      return await globalCache.getOrSet(cacheKey, async () => {
        const details = await this.getSchemeDetails(schemeCode);
        
        if (!details.data || details.data.length === 0) {
          throw new DataNotFoundError(`NAV history not found for scheme: ${schemeCode}`);
        }

        let navData = details.data;

        // Filter by date range if provided
        if (fromDate || toDate) {
          navData = navData.filter(record => {
            const recordDate = new Date(record.date);
            if (fromDate && recordDate < new Date(fromDate)) return false;
            if (toDate && recordDate > new Date(toDate)) return false;
            return true;
          });
        }

        return navData;
      }, 600) as Promise<MfApiNavRecord[]>;

    } catch (error) {
      if (error instanceof DataNotFoundError) {
        throw error;
      }
      throw new ProviderError(`Failed to get NAV history: ${error instanceof Error ? error.message : 'Unknown error'}`, {
        schemeCode,
        fromDate,
        toDate
      });
    }
  }
}

export const mfApiProvider = new MfApiProvider();