import { z } from 'zod';
import { mutualFundService } from '../services/mutualFundService.js';
import { formatMcpError } from '../utils/errors.js';

export const getLatestNavSchema = z.object({
  schemeCode: z.string().min(1).describe('Unique scheme code for the mutual fund')
});

export async function getLatestNav(args: z.infer<typeof getLatestNavSchema>) {
  try {
    const latestNav = await mutualFundService.getLatestNav(args.schemeCode);

    let summary = `Latest NAV for ${latestNav.schemeName}: ₹${latestNav.nav} (${latestNav.date})`;
    
    if (latestNav.change !== undefined) {
      const changeSymbol = latestNav.change >= 0 ? '+' : '';
      const changeText = latestNav.changePercent !== undefined 
        ? `${changeSymbol}₹${latestNav.change} (${changeSymbol}${latestNav.changePercent}%)`
        : `${changeSymbol}₹${latestNav.change}`;
      
      summary += ` | Change: ${changeText}`;
    }
    
    return {
      ok: true,
      input: args,
      summary,
      data: {
        nav: latestNav,
        performance: {
          isPositive: (latestNav.change || 0) >= 0,
          changeDescription: latestNav.change === undefined ? 'No previous data for comparison' :
                           latestNav.change > 0 ? 'Fund gained value' :
                           latestNav.change < 0 ? 'Fund lost value' : 'No change'
        }
      },
      source: {
        provider: 'mfapi',
        endpoint: `/mf/${args.schemeCode}/latest`,
        retrievedAt: latestNav.retrievedAt
      }
    };

  } catch (error) {
    const errorInfo = formatMcpError(error as Error);
    
    return {
      ok: false,
      input: args,
      summary: `Failed to get latest NAV for scheme ${args.schemeCode}: ${errorInfo.message}`,
      error: errorInfo,
      source: {
        provider: 'mfapi',
        endpoint: `/mf/${args.schemeCode}/latest`,
        retrievedAt: new Date().toISOString()
      }
    };
  }
}

export const getLatestNavTool = {
  name: 'get_latest_nav',
  description: 'Get the latest Net Asset Value (NAV) for a specific mutual fund scheme with change information',
  inputSchema: getLatestNavSchema,
  handler: getLatestNav
};