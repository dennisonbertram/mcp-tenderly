/**
 * MCP Tenderly Integration - Main Entry Point
 * Provides MCP server for blockchain forensic analysis
 */

import { MCPServer } from './mcp/server.js';
import { MCPServerConfig } from './mcp/types.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { config } from 'dotenv';

// Load environment variables
config();

// Export all modules for library usage
export * from './core/index.js';
export * from './simulation/index.js';
export * from './tracing/index.js';
export * from './forensics/index.js';
export * from './cache/index.js';
export * from './reporting/index.js';
export * from './tenderly/index.js';

// Export MCP server components
export { MCPServer } from './mcp/server.js';
export * from './mcp/types.js';

/**
 * Main entry point for running as MCP server
 */
async function main() {
  // Build configuration from environment variables
  const serverConfig: MCPServerConfig = {
    name: process.env.MCP_SERVER_NAME || 'mcp-tenderly',
    version: process.env.MCP_SERVER_VERSION || '1.0.0',
    description: process.env.MCP_SERVER_DESCRIPTION || 'MCP server for Tenderly blockchain analysis',
    tenderly: {
      accessKey: process.env.TENDERLY_API_KEY || '',
      accountId: process.env.TENDERLY_ACCOUNT_SLUG || '',
      projectId: process.env.TENDERLY_PROJECT_SLUG || '',
      apiBaseUrl: process.env.TENDERLY_API_URL || 'https://api.tenderly.co',
      nodeBaseUrl: process.env.TENDERLY_NODE_URL || 'https://rpc.tenderly.co',
      nodeRpcKeys: {
        'mainnet': process.env.TENDERLY_NODE_RPC_KEY_MAINNET || '',
        'ethereum': process.env.TENDERLY_NODE_RPC_KEY_MAINNET || '',
        'sepolia': process.env.TENDERLY_NODE_RPC_KEY_SEPOLIA || '',
        'goerli': process.env.TENDERLY_NODE_RPC_KEY_GOERLI || ''
      }
    },
    cache: {
      ttl: parseInt(process.env.CACHE_TTL || '3600'),
      maxSize: parseInt(process.env.CACHE_MAX_SIZE || '100'),
      persistPath: process.env.CACHE_PERSIST_PATH,
    },
    logging: {
      level: (process.env.LOG_LEVEL as any) || 'info',
      format: (process.env.LOG_FORMAT as any) || 'json',
    },
    rateLimiting: {
      maxRequests: parseInt(process.env.RATE_LIMIT_MAX || '100'),
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '60000'),
    },
  };

  // Validate required configuration
  if (!serverConfig.tenderly.accessKey) {
    console.error('Error: TENDERLY_API_KEY environment variable is required');
    process.exit(1);
  }

  if (!serverConfig.tenderly.projectId || !serverConfig.tenderly.accountId) {
    console.error('Error: TENDERLY_PROJECT_SLUG and TENDERLY_ACCOUNT_SLUG are required');
    process.exit(1);
  }

  try {
    // Create MCP server
    const server = new MCPServer(serverConfig);
    
    // Set up stdio transport for MCP protocol
    const transport = new StdioServerTransport();
    
    // Connect server to transport - THIS WAS MISSING!
    await server.connect(transport);
    
    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      console.log('\nShutting down MCP server...');
      await server.shutdown();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      console.log('\nShutting down MCP server...');
      await server.shutdown();
      process.exit(0);
    });

    console.log(`MCP Tenderly server v${serverConfig.version} started successfully`);
    console.log('Ready to accept connections via stdio');
    
    // Keep the process running
    process.stdin.resume();
  } catch (error) {
    console.error('Failed to start MCP server:', error);
    process.exit(1);
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}