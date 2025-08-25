/**
 * Integration test for trace_transaction MCP tool
 * Verifies the tool works end-to-end through the MCP server
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MCPServer } from '../../src/mcp/server';
import { config as dotenv } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv({ path: join(__dirname, '../../.env') });

describe('trace_transaction MCP tool', () => {
  let server: MCPServer;
  const testHash = '0x5cda7774d39b38f1e9545b8d737287a0231838a653986029d8fd53ba21ef6f27';
  const network = 'mainnet';

  beforeAll(async () => {
    const config = {
      name: 'test-server',
      version: '1.0.0',
      description: 'Test server for trace_transaction',
      tenderly: {
        accessKey: process.env.TENDERLY_API_KEY || '',
        accountId: process.env.TENDERLY_ACCOUNT_ID || 'crazyRabbitLTC',
        projectId: process.env.TENDERLY_PROJECT_ID || 'proposalsimulation',
        apiBaseUrl: 'https://api.tenderly.co',
        nodeBaseUrl: 'https://rpc.tenderly.co'
      },
      cache: {
        ttl: 3600,
        maxSize: 100
      },
      logging: {
        level: 'error',
        format: 'text'
      },
      features: {
        enableSimulation: true,
        enableTracing: true,
        enableReporting: true,
        enableCaching: true
      }
    };
    
    server = new MCPServer(config);
    await server.start();
  });

  afterAll(async () => {
    if (server) {
      await server.stop();
    }
  });

  it('should successfully trace a transaction', async () => {
    // Test through the client directly since getTools is not exposed
    const client = server.getTenderlyClient();
    const trace = await client.getTransactionTrace(testHash, network);
    
    expect(trace).toBeDefined();
    expect(trace.transactionHash).toBe(testHash);
    expect(trace.network).toBe(network);
    expect(trace.callTree).toBeDefined();
    expect(Array.isArray(trace.callTree)).toBe(true);
    expect(trace.callTree.length).toBeGreaterThan(0);
    
    // Verify call tree structure
    const firstCall = trace.callTree[0];
    expect(firstCall).toHaveProperty('type');
    expect(firstCall).toHaveProperty('from');
    expect(firstCall).toHaveProperty('to');
    expect(firstCall).toHaveProperty('gas');
    expect(firstCall).toHaveProperty('gasUsed');
    
    // Verify gas analysis
    expect(trace.gasAnalysis).toBeDefined();
    expect(trace.gasAnalysis).toHaveProperty('totalGas');
    expect(trace.gasAnalysis).toHaveProperty('gasUsed');
    expect(trace.gasAnalysis).toHaveProperty('gasPrice');
    expect(trace.gasAnalysis).toHaveProperty('gasCost');
  });

  it('should handle non-existent transactions gracefully', async () => {
    const client = server.getTenderlyClient();
    const badHash = '0x0000000000000000000000000000000000000000000000000000000000000000';
    
    // Should throw an error for non-existent transaction
    await expect(client.getTransactionTrace(badHash, network))
      .rejects
      .toThrow('not found');
  });
});