/**
 * Tests for MCP server types and schemas
 */

import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  MCPServerConfigSchema,
  MCPResourceSchema,
  MCPToolSchema,
  MCPPromptSchema,
  ResourceTemplateSchema,
  ToolRequestSchema,
  ToolResponseSchema,
  PromptArgumentSchema,
  type MCPServerConfig,
  type MCPResource,
  type MCPTool,
  type MCPPrompt,
} from '../../src/mcp/types';

describe('MCP Types', () => {
  describe('MCPServerConfig', () => {
    it('should validate valid server config', () => {
      const config: MCPServerConfig = {
        name: 'mcp-tenderly',
        version: '1.0.0',
        description: 'Blockchain forensic analysis server',
        tenderly: {
          apiKey: 'test-key',
          projectSlug: 'test-project',
          accountSlug: 'test-account',
          apiUrl: 'https://api.tenderly.co',
        },
        cache: {
          ttl: 3600,
          maxSize: 100,
          persistPath: '/tmp/cache',
        },
        logging: {
          level: 'info',
          format: 'json',
        },
        rateLimiting: {
          maxRequests: 100,
          windowMs: 60000,
        },
      };

      const result = MCPServerConfigSchema.parse(config);
      expect(result).toEqual(config);
    });

    it('should provide defaults for optional fields', () => {
      const minConfig = {
        name: 'mcp-tenderly',
        version: '1.0.0',
        tenderly: {
          apiKey: 'test-key',
          projectSlug: 'test-project',
          accountSlug: 'test-account',
        },
      };

      const result = MCPServerConfigSchema.parse(minConfig);
      expect(result.description).toBe('MCP server for Tenderly blockchain analysis');
      expect(result.cache.ttl).toBe(3600);
      expect(result.logging.level).toBe('info');
    });

    it('should reject invalid config', () => {
      const invalidConfig = {
        name: 'mcp-tenderly',
        // Missing version
        tenderly: {
          apiKey: 'test-key',
          // Missing required fields
        },
      };

      expect(() => MCPServerConfigSchema.parse(invalidConfig)).toThrow();
    });
  });

  describe('MCPResource', () => {
    it('should validate network resource', () => {
      const resource: MCPResource = {
        type: 'network',
        id: 'ethereum-mainnet',
        uri: 'resource://networks/ethereum-mainnet',
        name: 'Ethereum Mainnet',
        description: 'Ethereum mainnet configuration',
        mimeType: 'application/json',
        data: {
          chainId: 1,
          name: 'Ethereum Mainnet',
          rpcUrl: 'https://rpc.tenderly.co/fork/...',
        },
      };

      const result = MCPResourceSchema.parse(resource);
      expect(result).toEqual(resource);
    });

    it('should validate transaction resource', () => {
      const resource: MCPResource = {
        type: 'transaction',
        id: '0xabc123',
        uri: 'resource://transaction/mainnet/0xabc123',
        name: 'Transaction 0xabc123',
        mimeType: 'application/json',
        data: {
          hash: '0xabc123',
          network: 'mainnet',
          status: 'success',
        },
      };

      const result = MCPResourceSchema.parse(resource);
      expect(result.type).toBe('transaction');
    });

    it('should validate report resource', () => {
      const resource: MCPResource = {
        type: 'report',
        id: 'report-123',
        uri: 'resource://report/report-123',
        name: 'Forensic Report',
        description: 'Detailed forensic analysis',
        mimeType: 'text/markdown',
        data: '# Forensic Report\n...',
      };

      const result = MCPResourceSchema.parse(resource);
      expect(result.mimeType).toBe('text/markdown');
    });
  });

  describe('MCPTool', () => {
    it('should validate simulation tool', () => {
      const tool: MCPTool = {
        name: 'simulate_transaction',
        description: 'Simulate a blockchain transaction',
        inputSchema: z.object({
          network: z.string(),
          from: z.string(),
          to: z.string(),
          value: z.string(),
          data: z.string().optional(),
        }),
        handler: async (params) => ({
          success: true,
          data: { simulationId: 'sim-123' },
        }),
      };

      const result = MCPToolSchema.parse(tool);
      expect(result.name).toBe('simulate_transaction');
    });

    it('should validate analysis tool', () => {
      const tool: MCPTool = {
        name: 'analyze_trace',
        description: 'Analyze transaction trace',
        inputSchema: z.object({
          hash: z.string(),
          network: z.string(),
        }),
        handler: async (params) => ({
          success: true,
          data: { analysis: 'detailed' },
        }),
      };

      const result = MCPToolSchema.parse(tool);
      expect(result.description).toContain('trace');
    });

    it('should validate cache management tool', () => {
      const tool: MCPTool = {
        name: 'cache_clear',
        description: 'Clear cache',
        inputSchema: z.object({}),
        handler: async () => ({
          success: true,
          data: { cleared: true },
        }),
      };

      const result = MCPToolSchema.parse(tool);
      expect(result.name).toBe('cache_clear');
    });
  });

  describe('MCPPrompt', () => {
    it('should validate forensic investigation prompt', () => {
      const prompt: MCPPrompt = {
        name: 'forensic_investigation',
        title: 'Blockchain Forensic Investigation',
        description: 'Investigate wallet activity and patterns',
        arguments: [
          {
            name: 'address',
            description: 'Wallet address to investigate',
            required: true,
          },
          {
            name: 'network',
            description: 'Blockchain network',
            required: true,
          },
          {
            name: 'timeframe',
            description: 'Time period for analysis',
            required: false,
          },
        ],
        template: 'Investigate wallet {address} on {network} network',
      };

      const result = MCPPromptSchema.parse(prompt);
      expect(result.name).toBe('forensic_investigation');
      expect(result.arguments).toHaveLength(3);
    });

    it('should validate debug prompt', () => {
      const prompt: MCPPrompt = {
        name: 'debug_failed_transaction',
        title: 'Debug Failed Transaction',
        description: 'Debug why a transaction failed',
        arguments: [
          {
            name: 'hash',
            description: 'Transaction hash',
            required: true,
          },
          {
            name: 'network',
            description: 'Network name',
            required: true,
          },
        ],
        template: 'Debug transaction {hash} on {network}',
      };

      const result = MCPPromptSchema.parse(prompt);
      expect(result.title).toContain('Debug');
    });

    it('should validate gas optimization prompt', () => {
      const prompt: MCPPrompt = {
        name: 'gas_optimization',
        title: 'Gas Optimization Analysis',
        description: 'Analyze transaction for gas optimization',
        arguments: [
          {
            name: 'hash',
            description: 'Transaction hash',
            required: true,
          },
        ],
        template: 'Analyze gas usage for transaction {hash}',
      };

      const result = MCPPromptSchema.parse(prompt);
      expect(result.arguments[0].required).toBe(true);
    });
  });

  describe('Resource Templates', () => {
    it('should validate resource template with parameters', () => {
      const template = {
        uriTemplate: 'resource://transaction/{network}/{hash}',
        parameters: ['network', 'hash'],
        handler: async (params: Record<string, string>) => ({
          type: 'transaction' as const,
          id: params.hash,
          uri: `resource://transaction/${params.network}/${params.hash}`,
          name: `Transaction ${params.hash}`,
          mimeType: 'application/json',
          data: {},
        }),
      };

      const result = ResourceTemplateSchema.parse(template);
      expect(result.parameters).toEqual(['network', 'hash']);
    });
  });

  describe('Tool Request/Response', () => {
    it('should validate tool request', () => {
      const request = {
        tool: 'simulate_transaction',
        params: {
          network: 'mainnet',
          from: '0x123',
          to: '0x456',
          value: '1000000000000000000',
        },
      };

      const result = ToolRequestSchema.parse(request);
      expect(result.tool).toBe('simulate_transaction');
    });

    it('should validate tool response', () => {
      const response = {
        success: true,
        data: {
          simulationId: 'sim-123',
          gasUsed: '21000',
        },
      };

      const result = ToolResponseSchema.parse(response);
      expect(result.success).toBe(true);
    });

    it('should validate error response', () => {
      const response = {
        success: false,
        error: 'Transaction would revert',
      };

      const result = ToolResponseSchema.parse(response);
      expect(result.success).toBe(false);
      expect(result.error).toBe('Transaction would revert');
    });
  });

  describe('Prompt Arguments', () => {
    it('should validate required argument', () => {
      const arg = {
        name: 'address',
        description: 'Wallet address',
        required: true,
      };

      const result = PromptArgumentSchema.parse(arg);
      expect(result.required).toBe(true);
    });

    it('should validate optional argument with default', () => {
      const arg = {
        name: 'limit',
        description: 'Result limit',
        required: false,
        default: '100',
      };

      const result = PromptArgumentSchema.parse(arg);
      expect(result.default).toBe('100');
    });
  });
});