/**
 * Integration tests for MCP server with all primitives
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MCPServer } from '../../src/mcp/server';
import { MCPServerConfig } from '../../src/mcp/types';

describe('MCP Integration Tests', () => {
  let server: MCPServer;
  let config: MCPServerConfig;

  beforeEach(() => {
    config = {
      name: 'mcp-tenderly-test',
      version: '1.0.0',
      description: 'Test MCP Server',
      tenderly: {
        apiKey: 'test-api-key',
        projectSlug: 'test-project',
        accountSlug: 'test-account',
        apiUrl: 'https://api.tenderly.co',
      },
      cache: {
        ttl: 3600,
        maxSize: 100,
        persistPath: '/tmp/mcp-test-cache',
      },
      logging: {
        level: 'error', // Reduce noise in tests
        format: 'json',
      },
      rateLimiting: {
        maxRequests: 100,
        windowMs: 60000,
      },
    };
  });

  afterEach(async () => {
    if (server) {
      await server.shutdown();
    }
  });

  describe('Resources, Tools, and Prompts Integration', () => {
    it('should have all three primitives registered', async () => {
      server = new MCPServer(config);
      await server.start();

      // Check resources
      const resources = await server.listResources();
      expect(resources.length).toBeGreaterThan(0);
      expect(resources.some(r => r.type === 'network')).toBe(true);

      // Check tools
      const tools = server.listTools();
      expect(tools.length).toBeGreaterThan(0);
      expect(tools.some(t => t.name === 'simulate_transaction')).toBe(true);
      expect(tools.some(t => t.name === 'analyze_trace')).toBe(true);

      // Check prompts
      const prompts = server.listPrompts();
      expect(prompts.length).toBeGreaterThan(0);
      expect(prompts.some(p => p.name === 'forensic_investigation')).toBe(true);
    });

    it('should provide network configurations as resources', async () => {
      server = new MCPServer(config);
      await server.start();

      const mainnetResource = await server.getResource('resource://networks/mainnet');
      expect(mainnetResource).toBeDefined();
      expect(mainnetResource?.type).toBe('network');
      expect(mainnetResource?.data.chainId).toBe(1);
      expect(mainnetResource?.data.displayName).toBe('Ethereum Mainnet');

      const polygonResource = await server.getResource('resource://networks/polygon');
      expect(polygonResource).toBeDefined();
      expect(polygonResource?.data.chainId).toBe(137);
    });

    it('should handle dynamic resource templates', async () => {
      server = new MCPServer(config);
      await server.start();

      const txResource = await server.getResource('resource://transaction/mainnet/0xabc123');
      expect(txResource).toBeDefined();
      expect(txResource?.type).toBe('transaction');
      expect(txResource?.id).toBe('0xabc123');
      expect(txResource?.data.network).toBe('mainnet');
    });

    it('should execute simulation tools', async () => {
      server = new MCPServer(config);
      await server.start();

      // Mock the Tenderly client with complete data
      vi.spyOn(server.getTenderlyClient(), 'simulateTransaction').mockResolvedValue({
        transaction: {
          hash: '0xtest',
          block_number: 1000,
          status: true,
          gas_used: '21000',
          from: '0x0000000000000000000000000000000000000001',
          to: '0x0000000000000000000000000000000000000002',
          value: '1000000000000000000',
          input: '0x',
          gas: 100000,
          gas_price: '20000000000',
        },
        simulation: {
          id: 'sim-123',
          status: true,
          gas_used: 21000,
          block_number: 1000,
        },
        trace: [{
          type: 'CALL',
          from: '0x0000000000000000000000000000000000000001',
          to: '0x0000000000000000000000000000000000000002',
          value: '1000000000000000000',
          gas: 100000,
          gas_used: 21000,
          input: '0x',
          output: '0x',
        }],
        logs: [],
        asset_changes: [],
        balance_changes: [],
      } as any);

      const result = await server.executeTool('simulate_transaction', {
        network: 'mainnet',
        from: '0x0000000000000000000000000000000000000001',
        to: '0x0000000000000000000000000000000000000002',
        value: '1000000000000000000',
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('should render prompt templates with arguments', async () => {
      server = new MCPServer(config);
      await server.start();

      const rendered = await server.renderPrompt('forensic_investigation', {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb4',
        network: 'mainnet',
        timeframe: '7d',
      });

      expect(rendered).toContain('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb4');
      expect(rendered).toContain('mainnet');
      expect(rendered).toContain('7d');
      expect(rendered).toContain('Analyze');
      expect(rendered).toContain('Transaction patterns');
    });
  });

  describe('End-to-End Workflows', () => {
    it('should simulate and analyze a transaction', async () => {
      server = new MCPServer(config);
      await server.start();

      // Mock simulation with complete data
      const mockSimulation = {
        transaction: {
          hash: '0xabc',
          status: true,
          gas_used: '50000',
          from: '0x0000000000000000000000000000000000000001',
          to: '0x0000000000000000000000000000000000000002',
          value: '1000000000000000000',
          input: '0x',
          gas: 100000,
          gas_price: '20000000000',
          block_number: 1000,
        },
        simulation: {
          id: 'sim-456',
          status: true,
          gas_used: 50000,
          block_number: 1000,
        },
        trace: [{
          type: 'CALL',
          from: '0x0000000000000000000000000000000000000001',
          to: '0x0000000000000000000000000000000000000002',
          value: '1000000000000000000',
          gas: 100000,
          gas_used: 50000,
          input: '0x',
          output: '0x',
        }],
        logs: [],
        asset_changes: [],
        balance_changes: [],
      };

      vi.spyOn(server.getTenderlyClient(), 'simulateTransaction').mockResolvedValue(mockSimulation as any);
      
      // Mock getTransaction for trace analyzer
      vi.spyOn(server.getTenderlyClient(), 'getTransaction').mockResolvedValue({
        ...mockSimulation.transaction,
        traces: mockSimulation.trace,
      } as any);

      // Simulate transaction
      const simResult = await server.executeTool('simulate_transaction', {
        network: 'mainnet',
        from: '0x0000000000000000000000000000000000000001',
        to: '0x0000000000000000000000000000000000000002',
        value: '1000000000000000000',
      });

      expect(simResult.success).toBe(true);

      // Analyze trace
      const traceResult = await server.executeTool('analyze_trace', {
        hash: '0xabc',
        network: 'mainnet',
      });

      expect(traceResult.success).toBe(true);
    });

    it('should handle batch operations efficiently', async () => {
      server = new MCPServer(config);
      await server.start();

      // Mock cache operations
      vi.spyOn(server.getCacheManager(), 'clear').mockResolvedValue(undefined);

      const batch = {
        requests: [
          { tool: 'cache_clear', params: {} },
          { tool: 'cache_optimize', params: {} },
        ],
        parallel: true,
        continueOnError: true,
      };

      const result = await server.executeBatch(batch);
      expect(result.results).toHaveLength(2);
      expect(result.successCount).toBeGreaterThanOrEqual(1);
    });

    it('should generate forensic reports', async () => {
      server = new MCPServer(config);
      await server.start();

      const result = await server.executeTool('generate_report', {
        analysis: {
          title: 'Test Report',
          target: {
            type: 'wallet',
            address: '0x0000000000000000000000000000000000000001',
            network: 'mainnet',
          },
          findings: ['Finding 1', 'Finding 2'],
          summary: 'Test summary',
          methodology: 'Test methodology',
          recommendations: ['Recommendation 1'],
          metadata: {
            timestamp: new Date(),
            version: '1.0.0',
          },
        },
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle invalid tool names gracefully', async () => {
      server = new MCPServer(config);
      await server.start();

      const result = await server.executeTool('non_existent_tool', {});
      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });

    it('should validate tool parameters', async () => {
      server = new MCPServer(config);
      await server.start();

      const result = await server.executeTool('simulate_transaction', {
        // Missing required parameters
        network: 'mainnet',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid parameters');
    });

    it('should handle resource not found', async () => {
      server = new MCPServer(config);
      await server.start();

      const resource = await server.getResource('resource://invalid/path');
      expect(resource).toBeNull();
    });

    it('should handle prompt not found', async () => {
      server = new MCPServer(config);
      await server.start();

      await expect(
        server.renderPrompt('non_existent_prompt', {})
      ).rejects.toThrow('not found');
    });
  });

  describe('Performance and Caching', () => {
    it('should cache simulation results', async () => {
      server = new MCPServer(config);
      await server.start();

      const mockResult = {
        transaction: {
          hash: '0xdef',
          status: true,
          gas_used: '21000',
          from: '0x0000000000000000000000000000000000000001',
          to: '0x0000000000000000000000000000000000000002',
          value: '1000',
          input: '0x',
          gas: 100000,
          gas_price: '20000000000',
          block_number: 1000,
        },
        simulation: {
          id: 'sim-789',
          status: true,
          gas_used: 21000,
          block_number: 1000,
        },
        trace: [{
          type: 'CALL',
          from: '0x0000000000000000000000000000000000000001',
          to: '0x0000000000000000000000000000000000000002',
          value: '1000',
          gas: 100000,
          gas_used: 21000,
          input: '0x',
          output: '0x',
        }],
        logs: [],
        asset_changes: [],
        balance_changes: [],
      };

      const spy = vi.spyOn(server.getTenderlyClient(), 'simulateTransaction')
        .mockResolvedValue(mockResult as any);

      // First call - should hit the API
      await server.executeTool('simulate_transaction', {
        network: 'mainnet',
        from: '0x0000000000000000000000000000000000000001',
        to: '0x0000000000000000000000000000000000000002',
        value: '1000',
      });

      // Second call with same params - should use cache
      await server.executeTool('simulate_transaction', {
        network: 'mainnet',
        from: '0x0000000000000000000000000000000000000001',
        to: '0x0000000000000000000000000000000000000002',
        value: '1000',
      });

      // The API should only be called once due to caching
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should report progress for long operations', async () => {
      server = new MCPServer(config);
      await server.start();

      const progressReports: any[] = [];
      server.onProgress((report) => {
        progressReports.push(report);
      });

      await server.executeTool('analyze_pattern', {
        transactions: ['0x1', '0x2', '0x3'],
        network: 'mainnet',
      });

      expect(progressReports.length).toBeGreaterThan(0);
      expect(progressReports[0].operation).toBe('analyze_pattern');
      expect(progressReports[progressReports.length - 1].percentage).toBe(100);
    });
  });

  describe('MCP Protocol Compliance', () => {
    it('should expose server metadata', () => {
      server = new MCPServer(config);
      expect(server.getName()).toBe('mcp-tenderly-test');
      expect(server.getVersion()).toBe('1.0.0');
    });

    it('should support all required resource types', async () => {
      server = new MCPServer(config);
      await server.start();

      const resources = await server.listResources();
      const resourceTypes = new Set(resources.map(r => r.type));

      expect(resourceTypes.has('network')).toBe(true);
      expect(resourceTypes.has('cache')).toBe(true);
    });

    it('should support all required tool categories', async () => {
      server = new MCPServer(config);
      await server.start();

      const tools = server.listTools();
      const toolNames = tools.map(t => t.name);

      // Simulation tools
      expect(toolNames).toContain('simulate_transaction');
      expect(toolNames).toContain('replay_transaction');

      // Analysis tools
      expect(toolNames).toContain('analyze_trace');
      expect(toolNames).toContain('debug_transaction');

      // Forensic tools
      expect(toolNames).toContain('investigate_wallet');
      expect(toolNames).toContain('assess_risk');

      // Reporting tools
      expect(toolNames).toContain('generate_report');

      // Cache tools
      expect(toolNames).toContain('cache_clear');
    });

    it('should support all prompt categories', async () => {
      server = new MCPServer(config);
      await server.start();

      const prompts = server.listPrompts();
      const promptNames = prompts.map(p => p.name);

      expect(promptNames).toContain('forensic_investigation');
      expect(promptNames).toContain('debug_failed_transaction');
      expect(promptNames).toContain('security_audit');
      expect(promptNames).toContain('gas_optimization');
    });
  });
});