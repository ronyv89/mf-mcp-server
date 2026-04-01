import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

import { searchMutualFundsTool } from './tools/searchMutualFunds.js';
import { listMutualFundsTool } from './tools/listMutualFunds.js';
import { getMutualFundDetailsTool } from './tools/getMutualFundDetails.js';
import { getLatestNavTool } from './tools/getLatestNav.js';
import { getNavHistoryTool } from './tools/getNavHistory.js';
import { computeIndicatorsTool } from './tools/computeIndicators.js';
import { compareMutualFundsTool } from './tools/compareMutualFunds.js';
import { screenMutualFundsTool } from './tools/screenMutualFunds.js';

// Define all available tools
const tools = [
  searchMutualFundsTool,
  listMutualFundsTool,
  getMutualFundDetailsTool,
  getLatestNavTool,
  getNavHistoryTool,
  computeIndicatorsTool,
  compareMutualFundsTool,
  screenMutualFundsTool
];

export class MfMcpServer {
  private server: Server;

  constructor() {
    this.server = new Server(
      {
        name: 'mf-mcp-server',
        version: '1.0.0'
      },
      {
        capabilities: {
          tools: {}
        }
      }
    );

    this.setupToolHandlers();
    this.setupErrorHandling();
  }

  private setupToolHandlers(): void {
    // Handle tool listing
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: tools.map(tool => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema
        }))
      };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      const tool = tools.find(t => t.name === name);
      if (!tool) {
        throw new Error(`Unknown tool: ${name}`);
      }

      try {
        // Validate arguments against the tool's schema
        const validatedArgs = tool.inputSchema.parse(args);
        
        // Call the tool handler
        // TypeScript cannot link the inputSchema union branch to the handler branch so we use type assertion
        const result = await (tool.handler as any)(validatedArgs);
        
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2)
            }
          ]
        };
      } catch (error) {
        // Handle validation or execution errors
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: false,
                error: {
                  code: 'TOOL_EXECUTION_ERROR',
                  message: errorMessage,
                  tool: name,
                  timestamp: new Date().toISOString()
                }
              }, null, 2)
            }
          ]
        };
      }
    });
  }

  private setupErrorHandling(): void {
    // Handle uncaught errors
    this.server.onerror = (error) => {
      console.error('[MCP Server Error]', error);
    };

    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    
    console.error('MF MCP Server running on stdio');
  }
}

export default MfMcpServer;