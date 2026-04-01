import { z } from 'zod';
import { mutualFundService } from '../services/mutualFundService.js';
import { formatMcpError } from '../utils/errors.js';

export const searchMutualFundsSchema = z.object({
  query: z.string().min(1).describe('Search query for mutual fund schemes'),
  limit: z.number().int().min(1).max(50).default(10).describe('Maximum number of results to return'),
  amc: z.string().optional().describe('Filter by Asset Management Company (AMC) name'),
  category: z.string().optional().describe('Filter by fund category')
});

export async function searchMutualFunds(args: z.infer<typeof searchMutualFundsSchema>) {
  try {
    const results = await mutualFundService.searchFunds(
      args.query,
      args.limit,
      args.amc,
      args.category
    );

    const summary = `Found ${results.length} mutual funds matching "${args.query}"`;
    
    return {
      ok: true,
      input: args,
      summary,
      data: {
        results,
        count: results.length,
        query: args.query
      },
      source: {
        provider: 'mfapi',
        endpoint: '/mf/search',
        retrievedAt: new Date().toISOString()
      }
    };

  } catch (error) {
    const errorInfo = formatMcpError(error as Error);
    
    return {
      ok: false,
      input: args,
      summary: `Search failed: ${errorInfo.message}`,
      error: errorInfo,
      source: {
        provider: 'mfapi',
        endpoint: '/mf/search',
        retrievedAt: new Date().toISOString()
      }
    };
  }
}

export const searchMutualFundsTool = {
  name: 'search_mutual_funds',
  description: 'Search for mutual fund schemes by name, AMC, or other criteria using MFAPI',
  inputSchema: searchMutualFundsSchema,
  handler: searchMutualFunds
};