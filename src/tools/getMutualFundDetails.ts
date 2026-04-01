import { z } from 'zod';
import { mutualFundService } from '../services/mutualFundService.js';
import { formatMcpError } from '../utils/errors.js';

export const getMutualFundDetailsSchema = z.object({
  schemeCode: z.string().min(1).describe('Unique scheme code for the mutual fund')
});

export async function getMutualFundDetails(args: z.infer<typeof getMutualFundDetailsSchema>) {
  try {
    const details = await mutualFundService.getFundDetails(args.schemeCode);

    const summary = `Retrieved details for ${details.schemeName} (${args.schemeCode})`;
    
    return {
      ok: true,
      input: args,
      summary,
      data: {
        fund: details,
        schemeCode: args.schemeCode,
        hasHistoricalData: details.summary?.totalRecords > 0,
        dataRange: details.summary ? {
          from: details.summary.oldestDate,
          to: details.summary.latestDate,
          records: details.summary.totalRecords
        } : null
      },
      source: {
        provider: 'mfapi',
        endpoint: `/mf/${args.schemeCode}`,
        retrievedAt: new Date().toISOString()
      }
    };

  } catch (error) {
    const errorInfo = formatMcpError(error as Error);
    
    return {
      ok: false,
      input: args,
      summary: `Failed to get details for scheme ${args.schemeCode}: ${errorInfo.message}`,
      error: errorInfo,
      source: {
        provider: 'mfapi',
        endpoint: `/mf/${args.schemeCode}`,
        retrievedAt: new Date().toISOString()
      }
    };
  }
}

export const getMutualFundDetailsTool = {
  name: 'get_mutual_fund_details',
  description: 'Get detailed information about a specific mutual fund scheme including metadata and summary statistics',
  inputSchema: getMutualFundDetailsSchema,
  handler: getMutualFundDetails
};