import { z } from 'zod';
import { mutualFundService } from '../services/mutualFundService.js';
import { formatMcpError } from '../utils/errors.js';
import { isValidDateString } from '../utils/dates.js';

export const getNavHistorySchema = z.object({
  schemeCode: z.string().min(1).describe('Unique scheme code for the mutual fund'),
  fromDate: z.string().optional().refine(
    (val) => !val || isValidDateString(val),
    { message: 'fromDate must be in YYYY-MM-DD format' }
  ).describe('Start date for historical data (YYYY-MM-DD)'),
  toDate: z.string().optional().refine(
    (val) => !val || isValidDateString(val),
    { message: 'toDate must be in YYYY-MM-DD format' }
  ).describe('End date for historical data (YYYY-MM-DD)'),
  limit: z.number().int().min(1).max(1000).optional().describe('Maximum number of records to return (most recent)')
});

export async function getNavHistory(args: z.infer<typeof getNavHistorySchema>) {
  try {
    const history = await mutualFundService.getNavHistory(
      args.schemeCode,
      args.fromDate,
      args.toDate,
      args.limit
    );

    const dateRange = history.meta.fromDate && history.meta.toDate
      ? `${history.meta.fromDate} to ${history.meta.toDate}`
      : 'all available dates';

    const summary = `Retrieved ${history.data.length} NAV records for ${history.schemeName} (${dateRange})`;
    
    // Calculate basic statistics
    const navValues = history.data.map(record => record.nav);
    const minNav = Math.min(...navValues);
    const maxNav = Math.max(...navValues);
    const firstNav = history.data[0]?.nav;
    const lastNav = history.data[history.data.length - 1]?.nav;
    
    let totalReturn = 0;
    if (firstNav && lastNav && history.data.length > 1) {
      totalReturn = ((lastNav - firstNav) / firstNav) * 100;
    }

    return {
      ok: true,
      input: args,
      summary,
      data: {
        history,
        statistics: {
          totalRecords: history.data.length,
          dateRange: {
            from: history.meta.fromDate,
            to: history.meta.toDate
          },
          navRange: {
            min: minNav,
            max: maxNav,
            first: firstNav,
            last: lastNav
          },
          performance: {
            totalReturn: Math.round(totalReturn * 100) / 100,
            direction: totalReturn > 0 ? 'positive' : totalReturn < 0 ? 'negative' : 'neutral'
          }
        }
      },
      source: {
        provider: history.meta.dataSource,
        endpoint: `/mf/${args.schemeCode}`,
        retrievedAt: history.meta.retrievedAt
      }
    };

  } catch (error) {
    const errorInfo = formatMcpError(error as Error);
    
    return {
      ok: false,
      input: args,
      summary: `Failed to get NAV history for scheme ${args.schemeCode}: ${errorInfo.message}`,
      error: errorInfo,
      source: {
        provider: 'mfapi',
        endpoint: `/mf/${args.schemeCode}`,
        retrievedAt: new Date().toISOString()
      }
    };
  }
}

export const getNavHistoryTool = {
  name: 'get_nav_history',
  description: 'Get historical Net Asset Value (NAV) data for a mutual fund scheme with optional date filtering',
  inputSchema: getNavHistorySchema,
  handler: getNavHistory
};