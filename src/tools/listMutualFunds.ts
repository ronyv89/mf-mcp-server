import { z } from 'zod';
import { mutualFundService } from '../services/mutualFundService.js';
import { formatMcpError } from '../utils/errors.js';

export const listMutualFundsSchema = z.object({
  page: z.number().int().min(1).default(1).describe('Page number for pagination'),
  limit: z.number().int().min(1).max(100).default(20).describe('Number of funds per page')
});

export async function listMutualFunds(args: z.infer<typeof listMutualFundsSchema>) {
  try {
    const result = await mutualFundService.listFunds(args.page, args.limit);

    const summary = `Retrieved ${result.funds.length} funds (page ${args.page} of ${Math.ceil(result.pagination.total / args.limit)})`;
    
    return {
      ok: true,
      input: args,
      summary,
      data: result,
      source: {
        provider: 'mfapi',
        endpoint: '/mf',
        retrievedAt: new Date().toISOString()
      }
    };

  } catch (error) {
    const errorInfo = formatMcpError(error as Error);
    
    return {
      ok: false,
      input: args,
      summary: `Failed to list funds: ${errorInfo.message}`,
      error: errorInfo,
      source: {
        provider: 'mfapi',
        endpoint: '/mf',
        retrievedAt: new Date().toISOString()
      }
    };
  }
}

export const listMutualFundsTool = {
  name: 'list_mutual_funds',
  description: 'Get a paginated list of all available mutual fund schemes from MFAPI',
  inputSchema: listMutualFundsSchema,
  handler: listMutualFunds
};